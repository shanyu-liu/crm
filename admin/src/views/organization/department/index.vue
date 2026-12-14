<template>
  <div class="organization-department">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="部门名称">
          <DeptNameSelect v-model="filterForm.name" placeholder="请选择部门名称" />
        </ElFormItem>
        <ElFormItem label="负责人">
          <RemoteNameSelect
            v-model="filterForm.leader"
            :fetcher="searchUserNames"
            placeholder="请选择负责人"
          />
        </ElFormItem>
        <ElFormItem label="部门类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.type"
            placeholder="请选择"
            clearable
          >
            <ElOption label="省公司" value="省公司" />
            <ElOption label="分公司" value="分公司" />
            <ElOption label="部门" value="部门" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect fit-input-width v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption v-for="o in statusOptions" :key="o.value" :label="o.label" :value="o.value" />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 org:department:* 按钮权限显隐 -->
        <ElButton @click="toggleExpand">{{ isExpanded ? '折叠' : '展开' }}</ElButton>
        <ElButton v-if="can('export')" :icon="Document" :loading="exporting" @click="handleExport"
          >导出 Excel</ElButton
        >
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd()">新增</ElButton>
      </div>

      <div class="table-container">
        <DynamicTable
          ref="tableRef"
          menu="organization"
          sub-page="org_department"
          sub-module="dept_list"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          row-key="id"
          :tree-props="{ children: 'children' }"
          :default-expand-all="isExpanded"
          :tag-maps="deptTagMaps"
          :action-width="260"
          height="100%"
          empty-text="暂无部门数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 操作列：树形每行新增子部门/编辑/操作日志/删除，不参与编排；无任一行内权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('add')"
              link
              type="primary"
              @click="handleAdd((row as unknown as Department).id)"
              >新增</ElButton
            >
            <ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="handleEdit(row as unknown as Department)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as unknown as Department)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="department"
              :entity-id="(row as unknown as Department).id"
            />
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <!-- 新增/编辑对话框 -->
    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="1600px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="部门名称" prop="name">
          <ElInput v-model="form.name" placeholder="请输入部门名称" />
        </ElFormItem>
        <ElFormItem label="上级部门">
          <ElTreeSelect
            filterable
            v-model="form.parentId"
            :data="departmentTreeOptions"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择上级部门"
            clearable
            check-strictly
            :render-after-expand="false"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="部门类型" prop="type">
          <ElSelect
            fit-input-width
            filterable
            v-model="form.type"
            placeholder="请选择部门类型"
            style="width: 100%"
          >
            <ElOption label="省公司" value="省公司" />
            <ElOption label="分公司" value="分公司" />
            <ElOption label="部门" value="部门" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElInput v-model="form.leader" placeholder="请输入负责人" />
        </ElFormItem>
        <ElFormItem label="联系电话">
          <ElInput v-model="form.phone" placeholder="请输入联系电话" />
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInput v-model="form.orderNum" placeholder="请输入排序" style="width: 100%" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import { departmentApi, type Department } from '@/api/department'
  import { useDepartmentExport } from './exportConfig'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchUserNames } from '@/components/business/RemoteNameSelect/sources'
  import DeptNameSelect from '@/components/business/DeptNameSelect/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'OrganizationDepartment' })

  // 按钮权限：org:department:{动作}，超管由 hasAuth 内部放行
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`org:department:${action}`)
  const hasAnyRowAction = computed(() => ['add', 'edit', 'delete', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('organization-department')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 状态筛选选项取数据字典「部门状态」
  const { options: statusOptions } = useDictOptions('dept_status')

  // 部门类型标签配色（注入 DynamicTable 的 tag 列渲染，沿用原三色规则）
  const deptTagMaps = {
    type: {
      省公司: { tagType: 'danger' as const, label: '省公司' },
      分公司: { tagType: 'warning' as const, label: '分公司' },
      部门: { tagType: 'primary' as const, label: '部门' }
    }
  }

  const tableRef = ref()
  const loading = ref(false)
  const tableData = ref<Department[]>([])
  const isExpanded = ref(true)

  const filterForm = reactive({
    name: '',
    leader: '',
    type: '' as string,
    status: '' as number | ''
  })

  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const dialogTitle = computed(() => (isEditing.value ? '编辑部门' : '新增部门'))
  const submitLoading = ref(false)

  const formRef = ref<FormInstance>()
  const form = reactive<Partial<Department>>({
    id: undefined,
    name: '',
    parentId: null,
    type: undefined,
    leader: '',
    phone: '',
    orderNum: 0
  })

  const formRules: FormRules = {
    name: [{ required: true, message: '请输入部门名称', trigger: 'blur' }],
    type: [{ required: true, message: '请选择部门类型', trigger: 'change' }]
  }

  const departmentTreeOptions = computed(() => {
    if (isEditing.value && form.id) {
      return filterCurrentDepartment(tableData.value, form.id)
    }
    return tableData.value
  })

  function filterCurrentDepartment(departments: Department[], currentId: number): Department[] {
    return departments
      .filter((dept) => dept.id !== currentId)
      .map((dept) => ({
        ...dept,
        children: dept.children ? filterCurrentDepartment(dept.children, currentId) : []
      }))
  }

  async function loadDepartmentList() {
    loading.value = true
    try {
      const { data } = await departmentApi.getTree()
      tableData.value = applyDeptFilters(data || [])
    } catch (error: any) {
      ElMessage.error(error.message || '加载部门列表失败')
    } finally {
      loading.value = false
    }
  }

  function filterTreeByName(tree: Department[], keyword: string): Department[] {
    return tree.reduce<Department[]>((acc, item) => {
      const children = item.children ? filterTreeByName(item.children, keyword) : []
      if (item.name.includes(keyword) || children.length > 0) {
        acc.push({ ...item, children: children.length > 0 ? children : item.children })
      }
      return acc
    }, [])
  }

  /** 按负责人模糊匹配部门树（命中项或含命中子节点则保留） */
  function filterTreeByLeader(tree: Department[], keyword: string): Department[] {
    return tree.reduce<Department[]>((acc, item) => {
      const children = item.children ? filterTreeByLeader(item.children, keyword) : []
      if ((item.leader && item.leader.includes(keyword)) || children.length > 0) {
        acc.push({ ...item, children: children.length > 0 ? children : item.children })
      }
      return acc
    }, [])
  }

  /** 按部门类型精确匹配部门树（命中项或含命中子节点则保留） */
  function filterTreeByType(tree: Department[], type: string): Department[] {
    return tree.reduce<Department[]>((acc, item) => {
      const children = item.children ? filterTreeByType(item.children, type) : []
      if (item.type === type || children.length > 0) {
        acc.push({ ...item, children: children.length > 0 ? children : item.children })
      }
      return acc
    }, [])
  }

  /** 按状态精确匹配部门树（命中项或含命中子节点则保留） */
  function filterTreeByStatus(tree: Department[], status: number): Department[] {
    return tree.reduce<Department[]>((acc, item) => {
      const children = item.children ? filterTreeByStatus(item.children, status) : []
      if (item.status === status || children.length > 0) {
        acc.push({ ...item, children: children.length > 0 ? children : item.children })
      }
      return acc
    }, [])
  }

  /** 综合应用当前筛选条件（名称/负责人/类型/状态）到部门树 */
  function applyDeptFilters(tree: Department[]): Department[] {
    let list = tree
    if (filterForm.name) list = filterTreeByName(list, filterForm.name)
    if (filterForm.leader) list = filterTreeByLeader(list, filterForm.leader)
    if (filterForm.type) list = filterTreeByType(list, filterForm.type)
    if (filterForm.status !== '') list = filterTreeByStatus(list, Number(filterForm.status))
    return list
  }

  function handleSearch() {
    loadDepartmentList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', leader: '', type: '', status: '' })
    loadDepartmentList()
  }

  // 将部门树递归拍平成一维数组，供导出使用
  function flattenDepartments(tree: Department[]): Department[] {
    return tree.reduce<Department[]>((acc, item) => {
      acc.push(item)
      if (item.children && item.children.length > 0) {
        acc.push(...flattenDepartments(item.children))
      }
      return acc
    }, [])
  }

  // 导出：主表列与列表列一致,数据源为筛选后树拍平结果
  const { exporting, handleExport } = useDepartmentExport(
    async () => {
      const { data } = await departmentApi.getTree()
      return flattenDepartments(applyDeptFilters(data || []))
    },
    listColumns,
    hiddenCodes,
    deptTagMaps
  )

  // 展开/折叠切换：更新 default-expand-all 值后触发引擎整表重渲染读取新值
  function toggleExpand() {
    isExpanded.value = !isExpanded.value
    tableRef.value?.toggleTreeExpand()
  }

  function handleAdd(parentId?: number) {
    isEditing.value = false
    dialogVisible.value = true
    if (parentId) form.parentId = parentId
  }

  function handleEdit(row: Department) {
    isEditing.value = true
    dialogVisible.value = true
    Object.assign(form, {
      id: row.id,
      name: row.name,
      parentId: row.parentId,
      type: row.type,
      leader: row.leader,
      phone: row.phone,
      orderNum: row.orderNum
    })
  }

  async function handleDelete(row: Department) {
    try {
      await ElMessageBox.confirm(`确定要删除部门"${row.name}"吗？`, '提示', { type: 'warning' })
      await departmentApi.delete(row.id)
      ElMessage.success('删除成功')
      loadDepartmentList()
    } catch (error: any) {
      if (error !== 'cancel') ElMessage.error(error.message || '删除失败')
    }
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      const data = {
        name: form.name!,
        parentId: form.parentId,
        type: form.type || undefined,
        leader: form.leader || undefined,
        phone: form.phone || undefined,
        orderNum: form.orderNum
      }
      if (isEditing.value && form.id) {
        await departmentApi.update({ id: form.id, ...data })
        ElMessage.success('更新成功')
      } else {
        await departmentApi.add(data)
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      loadDepartmentList()
    } catch (error: any) {
      if (error !== false) ElMessage.error(error.message || '操作失败')
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, {
      id: undefined,
      name: '',
      parentId: null,
      type: undefined,
      leader: '',
      phone: '',
      orderNum: 0
    })
  }

  onMounted(() => {
    loadDepartmentList()
  })
</script>

<style lang="scss" scoped>
  .organization-department {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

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
        gap: 12px;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }
    }
  }
</style>
