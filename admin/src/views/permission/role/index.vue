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
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增</ElButton>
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
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleEdit(row as RoleItem)">编辑</ElButton>
            <ElButton link type="primary" @click="handleAssignPermissions(row as RoleItem)"
              >分配权限</ElButton
            >
            <ElButton link type="danger" @click="handleDelete(row as RoleItem)">删除</ElButton>
            <AuditLogButton entity-type="role" :entity-id="(row as RoleItem).id" />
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
      <div class="permission-tree-container">
        <div class="tree-header">
          <ElCheckbox
            v-model="checkAll"
            :indeterminate="isIndeterminate"
            @change="handleCheckAllChange"
          >
            全选/不全选
          </ElCheckbox>
          <ElButton link @click="handleExpandAll">
            {{ isTreeExpanded ? '折叠' : '展开' }}
          </ElButton>
        </div>
        <ElTree
          ref="treeRef"
          :data="menuTreeData"
          :props="{ label: 'name', children: 'children' }"
          node-key="id"
          show-checkbox
          :default-expand-all="isTreeExpanded"
          :default-checked-keys="checkedMenuIds"
          @check="handleTreeCheck"
        />
      </div>
      <template #footer>
        <ElButton @click="permissionDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleSubmitPermissions">确定</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed, nextTick } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { useRoleExport } from './exportConfig'
  import {
    getRoleList,
    addRole,
    updateRole,
    deleteRole,
    getRoleMenus,
    setRoleMenus,
    getMenuTree
  } from '@/api/permission'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'

  // 状态选项（筛选与表单共用）取数据字典「角色状态」
  // 表单用 optionsWithCurrent：补回当前值对应的已停用项，编辑存量记录时照常回显
  const { options: statusOptions, optionsWithCurrent: statusFormOptions } =
    useDictOptions('role_status')
  import { fetchAllPages } from '@/utils/http/pagination'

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

  interface MenuItem {
    id: number
    name: string
    children?: MenuItem[]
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
  const menuTreeData = ref<MenuItem[]>([])
  const treeRef = ref()
  const checkedMenuIds = ref<number[]>([])
  const checkAll = ref(false)
  const isIndeterminate = ref(false)
  const isTreeExpanded = ref(true)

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

  const handleAssignPermissions = async (row: RoleItem) => {
    currentRole.value = row
    permissionDialogVisible.value = true
    try {
      const [menuRes, permsRes] = await Promise.all([getMenuTree(), getRoleMenus(row.id)])
      menuTreeData.value = menuRes.data || []
      // 只回显叶子：保存时连半选父节点一起存，非 check-strictly 树回显父节点会深度勾选全部子菜单，
      // 用户原样点确定就把没授权的子菜单写进权限。父节点的全选/半选由叶子状态自动推出
      const leafIds = new Set(getLeafMenuIds(menuTreeData.value))
      const granted: number[] = permsRes.data || []
      checkedMenuIds.value = granted.filter((id) => leafIds.has(id))
      // 「授了父节点但子菜单一个没授」（如父菜单下后加了子菜单）在树上显示不出来，原样保存会丢掉
      // 父节点权限；非 check-strictly 树又无法只勾父不勾子，故提示用户确认后再保存
      const orphanParents = findGrantedParentsWithoutChild(menuTreeData.value, new Set(granted))
      if (orphanParents.length) {
        ElMessage.warning(
          `「${orphanParents.join('、')}」已授权但其下级菜单均未授权，树上无法显示，请勾选所需下级后再保存`
        )
      }
      // 弹窗不销毁时树实例复用，default-checked-keys 只在初次渲染生效，须显式设置
      await nextTick()
      treeRef.value?.setCheckedKeys(checkedMenuIds.value)
      updateCheckAllStatus()
    } catch {
      ElMessage.error('获取权限数据失败')
    }
  }

  const handleExpandAll = () => {
    isTreeExpanded.value = !isTreeExpanded.value
    const nodes = treeRef.value?.store?.nodesMap
    if (nodes) {
      Object.values(nodes).forEach((node: any) => {
        node.expanded = isTreeExpanded.value
      })
    }
  }

  const handleCheckAllChange = (val: any) => {
    if (val) {
      treeRef.value?.setCheckedKeys(getAllMenuIds(menuTreeData.value))
    } else {
      treeRef.value?.setCheckedKeys([])
    }
    isIndeterminate.value = false
  }

  const getAllMenuIds = (menus: MenuItem[]): number[] => {
    const ids: number[] = []
    const traverse = (items: MenuItem[]) => {
      items.forEach((item) => {
        ids.push(item.id)
        if (item.children?.length) traverse(item.children)
      })
    }
    traverse(menus)
    return ids
  }

  /** 已授权、有子节点、但子孙一个都没授权的菜单名称（授权树回显不出这种形态） */
  const findGrantedParentsWithoutChild = (menus: MenuItem[], granted: Set<number>): string[] => {
    const out: string[] = []
    // 返回该子树内是否有任一节点被授权
    const walk = (item: MenuItem): boolean => {
      const kids = item.children || []
      const anyKid = kids.map(walk).some(Boolean)
      if (kids.length && granted.has(item.id) && !anyKid) out.push(item.name)
      return granted.has(item.id) || anyKid
    }
    menus.forEach(walk)
    return out
  }

  /** 叶子菜单 id（无子节点的节点），供授权树回显 */
  const getLeafMenuIds = (menus: MenuItem[]): number[] => {
    const ids: number[] = []
    const traverse = (items: MenuItem[]) => {
      items.forEach((item) => {
        if (item.children?.length) traverse(item.children)
        else ids.push(item.id)
      })
    }
    traverse(menus)
    return ids
  }

  const handleTreeCheck = () => {
    updateCheckAllStatus()
  }

  const updateCheckAllStatus = () => {
    const checkedCount = treeRef.value?.getCheckedKeys()?.length || 0
    const allCount = getAllMenuIds(menuTreeData.value).length
    checkAll.value = checkedCount === allCount
    isIndeterminate.value = checkedCount > 0 && checkedCount < allCount
  }

  const handleSubmitPermissions = async () => {
    if (!currentRole.value) return
    try {
      const checkedKeys = treeRef.value?.getCheckedKeys() || []
      const halfCheckedKeys = treeRef.value?.getHalfCheckedKeys() || []
      const menuIds = [...checkedKeys, ...halfCheckedKeys]
      await setRoleMenus(currentRole.value.id, menuIds)
      ElMessage.success('分配权限成功')
      permissionDialogVisible.value = false
    } catch {
      ElMessage.error('分配权限失败')
    }
  }

  const resetPermissionForm = () => {
    currentRole.value = null
    menuTreeData.value = []
    checkedMenuIds.value = []
    checkAll.value = false
    isIndeterminate.value = false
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

    .permission-tree-container {
      max-height: 500px;
      overflow: auto;

      .tree-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        padding-bottom: 12px;
        border-bottom: 1px solid #ebeef5;
      }
    }
  }
</style>
