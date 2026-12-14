<template>
  <div class="permission-role">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="角色编号">
          <ElInput v-model="filterForm.code" placeholder="按角色编号搜索" clearable />
        </ElFormItem>
        <ElFormItem label="角色名称">
          <ElInput v-model="filterForm.keyword" placeholder="输入角色名称/标识" clearable />
        </ElFormItem>
        <ElFormItem label="角色状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.status"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="o in statusOptions" :key="o.value" :label="o.label" :value="o.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 perm:role:* 按钮权限显隐 -->
        <ElButton v-if="can('export')" :icon="Document" :loading="exporting" @click="handleExport"
          >导出 Excel</ElButton
        >
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd">新增</ElButton>
      </div>

      <div class="table-container">
        <DynamicTable
          menu="permission"
          sub-page="perm_role"
          sub-module="role_list"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :action-width="320"
          height="100%"
          empty-text="暂无角色数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 操作列按 perm:role:* 按钮权限显隐；无任一行内权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton v-if="can('edit')" link type="primary" @click="handleEdit(row as RoleItem)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('assign')"
              link
              type="primary"
              @click="handleAssignPermissions(row as RoleItem)"
              >分配权限</ElButton
            >
            <ElButton v-if="can('delete')" link type="danger" @click="handleDelete(row as RoleItem)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="role"
              :entity-id="(row as RoleItem).id"
            />
          </template>
        </DynamicTable>
      </div>

      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchRoleList"
          @current-change="fetchRoleList"
        />
      </div>
    </ElCard>

    <!-- 新增/编辑对话框 -->
    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="1600px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="角色标识" prop="label">
          <ElInput v-model="form.label" placeholder="请输入角色标识（英文）" />
        </ElFormItem>
        <ElFormItem label="角色名称" prop="roleName">
          <ElInput v-model="form.roleName" placeholder="请输入角色名称" />
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput v-model="form.remark" type="textarea" :rows="3" placeholder="请输入备注" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElRadioGroup v-model="form.status">
            <ElRadio v-for="o in statusFormOptions(form.status)" :key="o.value" :value="o.value">{{
              o.label
            }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDrawer>

    <!-- 分配权限抽屉 -->
    <ElDrawer
      v-model="permissionDialogVisible"
      title="分配权限"
      size="1600px"
      @closed="resetPermissionForm"
    >
      <!-- 菜单权限与字段权限分页签，确定时两者一并保存 -->
      <ElTabs v-model="permissionTab">
        <ElTabPane label="菜单权限" name="menu">
          <MenuPermTab ref="menuTabRef" :role-id="currentRole?.id ?? null" />
        </ElTabPane>
        <ElTabPane label="字段权限" name="field">
          <FieldPermTab ref="fieldTabRef" :role-id="currentRole?.id ?? null" />
        </ElTabPane>
      </ElTabs>
      <template #footer>
        <ElButton @click="permissionDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="permissionSaving" @click="handleSubmitPermissions">
          确定
        </ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { useRoleExport } from './exportConfig'
  import { getRoleList, addRole, updateRole, deleteRole } from '@/api/permission'
  import MenuPermTab from './components/MenuPermTab.vue'
  import FieldPermTab from './components/FieldPermTab.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { useAuth } from '@/composables/useAuth'

  // 按钮权限：perm:role:{动作}，超管由 hasAuth 内部放行；编辑（含表单里改状态）只看 edit
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`perm:role:${action}`)
  const hasAnyRowAction = computed(() =>
    ['edit', 'assign', 'delete', 'audit-log'].some((a) => can(a))
  )

  // 状态选项（筛选与表单共用）取数据字典「角色状态」
  // 表单用 optionsWithCurrent：补回当前值对应的已停用项，编辑存量记录时照常回显
  const { options: statusOptions, optionsWithCurrent: statusFormOptions } =
    useDictOptions('role_status')
  import { fetchAllPages } from '@/utils/http/pagination'
  import { errorText } from '@/utils/errorText'

  defineOptions({ name: 'PermissionRole' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('permission-role')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  interface RoleItem {
    id: number
    /** 角色业务编号（JS-年月-流水-校验位），列表展示取此字段替代裸主键 */
    code: string
    roleName: string
    label: string | null
    remark: string | null
    status: number
    createTime: string
    updateTime: string
  }

  const filterForm = reactive({
    code: '',
    keyword: '',
    status: undefined as number | undefined,
    // 创建时间范围 [起, 止]，daterange 组件绑定
    dateRange: undefined as [string, string] | undefined
  })

  const loading = ref(false)
  const tableData = ref<RoleItem[]>([])
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  const dialogVisible = ref(false)
  const dialogTitle = ref('')
  const formRef = ref<FormInstance>()
  const form = reactive({
    id: undefined as number | undefined,
    label: '',
    roleName: '',
    remark: '',
    status: 1
  })

  const formRules: FormRules = {
    roleName: [{ required: true, message: '请输入角色名称', trigger: 'blur' }]
  }
  // 权限分配
  const permissionDialogVisible = ref(false)
  const currentRole = ref<RoleItem | null>(null)
  const permissionTab = ref<'menu' | 'field'>('menu')
  const permissionSaving = ref(false)
  const menuTabRef = ref<InstanceType<typeof MenuPermTab>>()
  const fieldTabRef = ref<InstanceType<typeof FieldPermTab>>()

  /** 构造查询参数：列表与导出共用，避免筛选项两处维护漂移 */
  const buildQuery = () => ({
    code: filterForm.code || undefined,
    keyword: filterForm.keyword || undefined,
    status: filterForm.status,
    startTime: filterForm.dateRange?.[0],
    endTime: filterForm.dateRange?.[1]
  })

  const fetchRoleList = async () => {
    loading.value = true
    try {
      const params = {
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      }
      const { data } = await getRoleList(params)
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch {
      ElMessage.error('获取角色列表失败')
    } finally {
      loading.value = false
    }
  }

  const handleSearch = () => {
    pagination.page = 1
    fetchRoleList()
  }

  /** 重置筛选并重新查询 */
  const handleReset = () => {
    Object.assign(filterForm, {
      code: '',
      keyword: '',
      status: undefined,
      dateRange: undefined
    })
    handleSearch()
  }

  // 导出：主表列与列表列一致,按当前筛选拉全量
  const { exporting, handleExport } = useRoleExport(
    async () => {
      const list = await fetchAllPages((p) => getRoleList({ ...buildQuery(), ...p }))
      return list as unknown as Record<string, unknown>[]
    },
    listColumns,
    hiddenCodes
  )

  const handleAdd = () => {
    dialogTitle.value = '新增角色'
    dialogVisible.value = true
  }

  const handleEdit = (row: RoleItem) => {
    dialogTitle.value = '编辑角色'
    Object.assign(form, {
      id: row.id,
      label: row.label || '',
      roleName: row.roleName,
      remark: row.remark || '',
      status: row.status
    })
    dialogVisible.value = true
  }

  const handleDelete = async (row: RoleItem) => {
    try {
      await ElMessageBox.confirm('确定要删除该角色吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
      await deleteRole(row.id)
      ElMessage.success('删除成功')
      fetchRoleList()
    } catch (error: any) {
      if (error !== 'cancel') {
        ElMessage.error(error.message || '删除失败')
      }
    }
  }

  const handleSubmit = async () => {
    if (!formRef.value) return
    await formRef.value.validate(async (valid) => {
      if (valid) {
        try {
          const data = {
            roleName: form.roleName,
            label: form.label || undefined,
            remark: form.remark || undefined,
            status: form.status
          }
          if (form.id) {
            await updateRole({ id: form.id, ...data })
          } else {
            await addRole(data)
          }
          ElMessage.success(form.id ? '更新成功' : '新增成功')
          dialogVisible.value = false
          fetchRoleList()
        } catch {
          ElMessage.error('操作失败')
        }
      }
    })
  }

  const resetForm = () => {
    formRef.value?.resetFields()
    Object.assign(form, { id: undefined, label: '', roleName: '', remark: '', status: 1 })
  }

  // 分配权限：两个页签按 roleId 自动加载回显，关闭弹窗时置空 currentRole 触发页签清空
  const handleAssignPermissions = (row: RoleItem) => {
    permissionTab.value = 'menu'
    currentRole.value = row
    permissionDialogVisible.value = true
  }

  /**
   * 确定：菜单权限与字段权限一并保存。两个页签都加载成功才提交，避免只存一半；
   * 先存菜单再存字段，不做回滚：任一步失败即按步骤提示并保留抽屉，重试时两者都是整体覆盖、可重复提交。
   * 两个保存接口已关闭请求层自动弹窗，错误提示只在此处统一给出，避免重复弹窗
   */
  const handleSubmitPermissions = async () => {
    const role = currentRole.value
    const menuTab = menuTabRef.value
    const fieldTab = fieldTabRef.value
    if (!role || !menuTab || !fieldTab) return
    if (!menuTab.ready || !fieldTab.ready) {
      ElMessage.warning('权限数据未加载完成，请稍后再试')
      return
    }
    permissionSaving.value = true
    try {
      // 菜单失败：字段不再提交
      try {
        await menuTab.save(role.id)
      } catch (error) {
        // 取接口返回的原因，取不到则省掉冒号和原因
        const reason = errorText(error, '')
        ElMessage.error(
          reason
            ? `菜单权限保存失败：${reason}，字段权限未保存`
            : '菜单权限保存失败，字段权限未保存'
        )
        return
      }
      // 菜单已落库、字段失败：抽屉保留，用户可直接再点确定
      try {
        await fieldTab.save(role.id)
      } catch (error) {
        const reason = errorText(error, '')
        ElMessage.error(
          reason
            ? `菜单权限已保存，字段权限保存失败：${reason}，请重试`
            : '菜单权限已保存，字段权限保存失败，请重试'
        )
        return
      }
      ElMessage.success('分配权限成功')
      permissionDialogVisible.value = false
    } finally {
      permissionSaving.value = false
    }
  }

  // 抽屉关闭后置空当前角色，两个页签随 roleId 变为 null 自行清空
  const resetPermissionForm = () => {
    currentRole.value = null
  }

  onMounted(() => {
    fetchRoleList()
  })
</script>

<style lang="scss" scoped>
  .permission-role {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;

    .filter-card {
      margin-bottom: 16px;
      border-radius: 12px;
      border: none !important;
      box-shadow: none !important;
      flex-shrink: 0;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }
    }

    .table-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      border-radius: 12px;
      border: none !important;
      box-shadow: none !important;

      :deep(.el-card__body) {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        padding: 16px;
      }

      .table-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 16px;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
