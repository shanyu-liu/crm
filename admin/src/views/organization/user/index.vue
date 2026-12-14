<template>
  <div class="organization-user">
    <div class="user-layout">
      <!-- 左侧：部门树卡片 -->
      <ElCard shadow="never" class="dept-tree-card">
        <div class="tree-header">
          <span class="tree-title">部门列表</span>
        </div>
        <ElInput v-model="deptFilterText" placeholder="请输入内容" clearable class="tree-search" />
        <ElScrollbar class="tree-container">
          <ElTree
            ref="treeRef"
            :data="departmentTree"
            :props="{ label: 'name', children: 'children' }"
            :filter-node-method="filterNode"
            node-key="id"
            default-expand-all
            highlight-current
            @node-click="handleDeptClick"
          />
        </ElScrollbar>
      </ElCard>

      <!-- 右侧：筛选 + 表格 -->
      <div class="user-content">
        <!-- 筛选卡片 -->
        <ElCard shadow="never" class="filter-card">
          <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
            <ElFormItem label="员工查询">
              <ElInput v-model="filterForm.keyword" placeholder="输入姓名/账号/手机号" clearable />
            </ElFormItem>
            <ElFormItem label="员工状态">
              <ElSelect v-model="filterForm.status" placeholder="全部" clearable filterable>
                <ElOption
                  v-for="o in userStatusOptions"
                  :key="o.value"
                  :label="o.label"
                  :value="o.value"
                />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="岗位">
              <ElSelect v-model="filterForm.positionId" placeholder="全部" clearable filterable>
                <ElOption
                  v-for="pos in positionList"
                  :key="pos.id"
                  :label="pos.name"
                  :value="pos.id"
                />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="入职时间">
              <ElDatePicker
                v-model="filterForm.dateRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                clearable
              />
            </ElFormItem>
          </FilterBar>
        </ElCard>

        <!-- 表格卡片 -->
        <ElCard shadow="never" class="table-card">
          <div class="table-header">
            <!-- 工具栏按钮按 org:user:* 按钮权限显隐：设置岗位/角色归 edit，批量删除归 delete -->
            <ElButton v-if="can('import')" type="primary" plain @click="handleImport"
              >导入</ElButton
            >
            <ElButton
              v-if="can('edit')"
              type="primary"
              plain
              :disabled="selectedRows.length === 0"
              @click="handleBatchSetPosition"
              >设置岗位</ElButton
            >
            <ElButton
              v-if="can('edit')"
              type="primary"
              plain
              :disabled="selectedRows.length === 0"
              @click="handleBatchSetRole"
              >设置角色</ElButton
            >
            <ElButton
              v-if="can('delete')"
              type="danger"
              plain
              :disabled="selectedRows.length === 0"
              @click="handleBatchDelete"
              >批量删除</ElButton
            >
            <ElButton
              v-if="can('export')"
              type="primary"
              plain
              :loading="exporting"
              @click="handleExport"
              >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
            >
            <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
            <ElButton v-if="can('add')" type="primary" @click="handleAdd">新增</ElButton>
          </div>

          <div class="table-container">
            <DynamicTable
              ref="tableRef"
              menu="organization"
              sub-page="org_user"
              sub-module="user_list"
              :data="tableData"
              :data-loading="loading"
              :hidden-codes="hiddenCodes"
              selection
              row-key="id"
              :action-width="210"
              height="100%"
              empty-text="暂无用户数据"
              @selection-change="handleSelectionChange"
              @columns-loaded="onColumnsLoaded"
            >
              <!-- 所属部门/岗位/角色：嵌套对象取值 -->
              <template #col:department="{ row }">{{
                (row as UserRow).department?.name || '-'
              }}</template>
              <template #col:position="{ row }">{{
                (row as UserRow).position?.name || '-'
              }}</template>
              <template #col:role="{ row }">
                {{ (row as UserRow).userRoles?.map((ur) => ur.role?.name).join(', ') || '-' }}
              </template>
              <!-- 手机号脱敏 -->
              <template #col:phone="{ row }">{{
                maskPhone((row as UserRow).phone ?? '')
              }}</template>
              <!-- 状态开关：切换启用/禁用，失败回滚；无 org:user:edit 时只读 -->
              <template #col:status="{ row }">
                <ElSwitch
                  :disabled="!can('edit')"
                  :model-value="normalizeBinarySwitchValue((row as AdminUser).status)"
                  :active-value="1"
                  :inactive-value="0"
                  @update:model-value="(val) => handleToggleStatus(row as AdminUser, val)"
                />
              </template>
              <!-- 操作列：编辑/操作日志/删除，不参与编排；无任一行内权限时整列隐藏 -->
              <template v-if="hasAnyRowAction" #actions="{ row }">
                <ElButton
                  v-if="can('edit')"
                  link
                  type="primary"
                  @click="handleEdit(row as AdminUser)"
                  >编辑</ElButton
                >
                <ElButton
                  v-if="can('delete')"
                  link
                  type="danger"
                  @click="handleDelete(row as AdminUser)"
                  >删除</ElButton
                >
                <AuditLogButton
                  v-if="can('audit-log')"
                  entity-type="user"
                  :entity-id="(row as AdminUser).id"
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
              @size-change="
                () => {
                  pagination.page = 1
                  loadUserList()
                }
              "
              @current-change="loadUserList"
            />
          </div>
        </ElCard>
      </div>
    </div>

    <!-- 新增/编辑对话框 -->
    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="1600px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="姓名" prop="name">
          <ElInput v-model="form.name" placeholder="请输入姓名" maxlength="20" />
        </ElFormItem>
        <ElFormItem label="账号" prop="username">
          <ElInput v-model="form.username" :disabled="isEditing" placeholder="请输入账号" />
        </ElFormItem>
        <ElFormItem v-if="!isEditing" label="密码" prop="password">
          <ElInput v-model="form.password" type="password" show-password placeholder="请输入密码" />
        </ElFormItem>
        <ElFormItem label="手机号" prop="phone">
          <ElInput v-model="form.phone" placeholder="请输入手机号" maxlength="11" />
        </ElFormItem>
        <ElFormItem label="所属部门" prop="departmentId">
          <ElTreeSelect
            filterable
            v-model="form.departmentId"
            :data="departmentTree.filter((d: any) => d.id !== 0)"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择部门"
            clearable
            check-strictly
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="岗位">
          <ElSelect
            fit-input-width
            filterable
            v-model="form.positionId"
            placeholder="请选择岗位"
            clearable
            style="width: 100%"
          >
            <ElOption v-for="pos in positionList" :key="pos.id" :label="pos.name" :value="pos.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="角色">
          <ElSelect
            fit-input-width
            filterable
            v-model="form.roleIds"
            multiple
            placeholder="请选择角色"
            clearable
            style="width: 100%"
          >
            <ElOption
              v-for="role in roleList"
              :key="role.id"
              :label="role.roleName"
              :value="role.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="邮箱" prop="email">
          <ElInput v-model="form.email" placeholder="请输入邮箱" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDrawer>

    <!-- 批量设置岗位抽屉 -->
    <ElDrawer v-model="positionDialogVisible" title="设置岗位" size="1600px">
      <ElForm :model="positionForm" label-width="80px">
        <ElFormItem label="岗位">
          <ElInput v-model="positionForm.positionName" placeholder="请输入岗位" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="positionDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleConfirmSetPosition">确定</ElButton>
      </template>
    </ElDrawer>

    <!-- 批量设置角色抽屉 -->
    <ElDrawer v-model="roleDialogVisible" title="设置角色" size="1600px">
      <ElForm :model="roleForm" label-width="80px">
        <ElFormItem label="角色">
          <ElSelect
            fit-input-width
            filterable
            v-model="roleForm.roleIds"
            multiple
            placeholder="请选择角色"
            style="width: 100%"
          >
            <ElOption label="系统管理员" :value="1" />
            <ElOption label="普通用户" :value="2" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="roleDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleConfirmSetRole">确定</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted, nextTick } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { userApi, type AdminUser } from '@/api/user'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useUserExport } from './exportConfig'
  import { departmentApi, type Department } from '@/api/department'
  import { getPositionList } from '@/api/organization'
  import { getRoleList } from '@/api/permission'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { maskPhone } from '@/utils/dataprocess/format'
  import { normalizeBinarySwitchValue } from '@/utils/switchValue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'OrganizationUser' })

  // 按钮权限：org:user:{动作}，超管由 hasAuth 内部放行
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`org:user:${action}`)
  const hasAnyRowAction = computed(() => ['edit', 'delete', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('organization-user')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 员工状态筛选选项：取字典 user_status
  const { options: userStatusOptions } = useDictOptions('user_status')

  // 用户列表行视图：列表接口返回嵌套对象（与详情态 AdminUser 的扁平字段不同），供列插槽取值
  interface UserRow {
    department?: { name?: string }
    position?: { name?: string }
    userRoles?: { role?: { name?: string } }[]
    phone?: string
  }

  // 部门树
  const treeRef = ref()
  const deptFilterText = ref('')
  const departmentTree = ref<Department[]>([])
  const selectedDeptId = ref<number>()

  // 表格
  const tableRef = ref()
  const loading = ref(false)
  const tableData = ref<AdminUser[]>([])
  const selectedRows = ref<AdminUser[]>([])

  const filterForm = reactive({
    keyword: '',
    status: '' as any,
    positionId: '' as number | '',
    dateRange: undefined as [string, string] | undefined
  })

  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  // 对话框
  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const dialogTitle = computed(() => (isEditing.value ? '编辑用户' : '新增用户'))
  const submitLoading = ref(false)

  const formRef = ref<FormInstance>()
  const form = reactive({
    id: undefined as number | undefined,
    name: '',
    username: '',
    password: '',
    departmentId: undefined as number | undefined,
    positionId: undefined as number | undefined,
    roleIds: [] as number[],
    phone: '',
    email: ''
  })

  const formRules: FormRules = {
    name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
    username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
    password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
    // 手机号、邮箱非必填；邮箱填写时才校验格式（留空自动跳过）
    email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
    departmentId: [{ required: true, message: '请选择部门', trigger: 'change' }]
  }

  // 岗位和角色列表
  const positionList = ref<{ id: number; name: string }[]>([])
  const roleList = ref<{ id: number; roleName: string }[]>([])

  const positionDialogVisible = ref(false)
  const positionForm = reactive({ positionName: '' })

  const roleDialogVisible = ref(false)
  const roleForm = reactive({ roleIds: [] as number[] })

  // 部门树加载
  async function loadDepartmentList() {
    try {
      const { data } = await departmentApi.getTree()
      const deptList = data || []
      departmentTree.value = [
        { id: 0, name: '全部', children: [], parentId: null } as Department,
        ...deptList
      ]
    } catch {
      // 请求错误由 http 拦截器统一提示，此处不重复弹出
    }
  }

  watch(deptFilterText, (val) => treeRef.value?.filter(val))

  const filterNode = (value: string, data: any) => !value || data.name.includes(value)

  function handleDeptClick(data: Department) {
    selectedDeptId.value = data.id === 0 ? undefined : data.id
    pagination.page = 1
    loadUserList()
  }

  // 用户列表加载
  async function loadUserList() {
    loading.value = true
    try {
      const { data } = await userApi.getList({
        keyword: filterForm.keyword || undefined,
        departmentId: selectedDeptId.value || undefined,
        status: filterForm.status !== '' ? filterForm.status : undefined,
        positionId: filterForm.positionId === '' ? undefined : Number(filterForm.positionId),
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = (data?.list || []).map((row) => ({
        ...row,
        status: normalizeBinarySwitchValue(row.status)
      }))
      pagination.total = data?.pagination?.total || 0
    } catch {
      // 请求错误由 http 拦截器统一提示，此处不重复弹出
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    loadUserList()
  }

  function handleReset() {
    filterForm.keyword = ''
    filterForm.status = ''
    filterForm.positionId = ''
    filterForm.dateRange = undefined
    pagination.page = 1
    loadUserList()
  }

  function handleSelectionChange(selection: Record<string, unknown>[]) {
    selectedRows.value = selection as unknown as AdminUser[]
  }

  function handleAdd() {
    isEditing.value = false
    dialogVisible.value = true
  }

  function handleEdit(row: any) {
    isEditing.value = true
    dialogVisible.value = true
    Object.assign(form, {
      id: row.id,
      name: row.name || '',
      username: row.username,
      password: '',
      departmentId: row.departmentId,
      positionId: row.positionId,
      roleIds: row.userRoles?.map((ur: any) => ur.role?.id) || [],
      phone: row.phone || '',
      email: row.email || ''
    })
  }

  async function handleDelete(row: any) {
    try {
      await ElMessageBox.confirm(`确定要删除用户"${row.name || row.username}"吗？`, '提示', {
        type: 'warning'
      })
      await userApi.delete(row.id)
      ElMessage.success('删除成功')
      loadUserList()
    } catch {
      // 取消确认无需提示；请求失败由 http 拦截器统一提示
    }
  }

  async function handleStatusChange(row: AdminUser) {
    try {
      const status = normalizeBinarySwitchValue(row.status)
      row.status = status
      await userApi.updateStatus(row.id, status)
      ElMessage.success('状态更新成功')
    } catch {
      // 请求失败由 http 拦截器统一提示，此处仅回滚开关状态
      row.status = row.status === 1 ? 0 : 1
    }
  }

  // 状态列开关切换：先写回行值再提交，失败由 handleStatusChange 回滚
  function handleToggleStatus(row: AdminUser, val: number | string | boolean) {
    row.status = normalizeBinarySwitchValue(val)
    handleStatusChange(row)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      if (isEditing.value && form.id) {
        await userApi.update({
          id: form.id,
          name: form.name,
          phone: form.phone,
          email: form.email,
          departmentId: form.departmentId,
          positionId: form.positionId,
          roleIds: form.roleIds
        })
        ElMessage.success('更新成功')
      } else {
        await userApi.add({
          username: form.username,
          password: form.password,
          name: form.name,
          phone: form.phone,
          email: form.email,
          departmentId: form.departmentId,
          positionId: form.positionId,
          roleIds: form.roleIds
        })
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      loadUserList()
    } catch {
      // 表单校验失败由表单内联提示，请求错误由 http 拦截器统一提示，此处无需处理
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, {
      id: undefined,
      name: '',
      username: '',
      password: '',
      departmentId: undefined,
      positionId: undefined,
      roleIds: [],
      phone: '',
      email: ''
    })
  }

  async function handleBatchDelete() {
    try {
      await ElMessageBox.confirm(
        `确定要删除选中的 ${selectedRows.value.length} 个用户吗？`,
        '提示',
        { type: 'warning' }
      )
      const ids = selectedRows.value.map((row) => row.id)
      await userApi.batchDelete(ids)
      ElMessage.success('批量删除成功')
      loadUserList()
    } catch {
      // 取消确认无需提示；请求失败由 http 拦截器统一提示
    }
  }

  function handleBatchSetPosition() {
    positionDialogVisible.value = true
  }

  async function handleConfirmSetPosition() {
    if (!positionForm.positionName) {
      ElMessage.warning('请输入岗位')
      return
    }
    ElMessage.info('批量设置岗位功能开发中')
    positionDialogVisible.value = false
    positionForm.positionName = ''
  }

  function handleBatchSetRole() {
    roleDialogVisible.value = true
  }

  async function handleConfirmSetRole() {
    if (roleForm.roleIds.length === 0) {
      ElMessage.warning('请选择角色')
      return
    }
    ElMessage.info('批量设置角色功能开发中')
    roleDialogVisible.value = false
    roleForm.roleIds = []
  }

  function handleImport() {
    ElMessage.info('导入功能开发中')
  }

  // 导出：主表列与列表列一致,按当前部门/筛选拉全量
  const { exporting, progressText, handleExport } = useUserExport(
    () =>
      fetchAllPages((p) =>
        userApi.getList({
          keyword: filterForm.keyword || undefined,
          departmentId: selectedDeptId.value || undefined,
          status: filterForm.status !== '' ? filterForm.status : undefined,
          positionId: filterForm.positionId === '' ? undefined : Number(filterForm.positionId),
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      ),
    listColumns,
    hiddenCodes
  )

  async function loadPositionAndRoleList() {
    try {
      const [positions, roles] = await Promise.all([
        fetchAllPages((p) => getPositionList(p)),
        fetchAllPages((p) => getRoleList(p))
      ])
      positionList.value = positions
      roleList.value = roles
    } catch {
      // 静默失败，不阻塞页面
    }
  }

  onMounted(async () => {
    await loadDepartmentList()
    await nextTick()
    treeRef.value?.setCurrentKey(0)
    loadUserList()
    loadPositionAndRoleList()
  })
</script>

<style lang="scss" scoped>
  .organization-user {
    height: 100%;
    display: flex;
    flex-direction: column;

    .user-layout {
      display: flex;
      gap: 16px;
      height: 100%;
      overflow: hidden;

      .dept-tree-card {
        width: 280px;
        flex-shrink: 0;
        border-radius: 12px;
        border: none !important;
        box-shadow: none !important;
        display: flex;
        flex-direction: column;
        overflow: hidden;

        :deep(.el-card__body) {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          padding: 20px;
        }

        .tree-header {
          margin-bottom: 16px;

          .tree-title {
            font-size: 16px;
            font-weight: 500;
          }
        }

        .tree-search {
          margin-bottom: 16px;
        }

        .tree-container {
          flex: 1;
          overflow: hidden;
        }
      }

      .user-content {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 16px;
        overflow: hidden;

        .filter-card {
          flex-shrink: 0;
          border: none !important;
          box-shadow: none !important;
          border-radius: 12px;

          :deep(.el-card__body) {
            padding: 12px 20px;
          }
        }

        .table-card {
          flex: 1;
          border: none !important;
          box-shadow: none !important;
          border-radius: 12px;
          overflow: hidden;
          display: flex;
          flex-direction: column;

          :deep(.el-card__body) {
            padding: 20px;
            height: 100%;
            display: flex;
            flex-direction: column;
          }

          .table-header {
            flex-shrink: 0;
            margin-bottom: 16px;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 12px;
          }

          .table-container {
            flex: 1;
            overflow: hidden;
          }

          .pagination-container {
            flex-shrink: 0;
            display: flex;
            justify-content: flex-end;
            margin-top: 16px;
          }
        }
      }
    }
  }
</style>
