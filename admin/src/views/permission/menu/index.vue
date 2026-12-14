<template>
  <div class="permission-menu">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="菜单名称">
          <ElInput v-model="filterForm.keyword" placeholder="输入菜单名称" clearable />
        </ElFormItem>
        <ElFormItem label="菜单类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.type"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="o in menuTypeOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="权限标识">
          <ElInput v-model="filterForm.perms" placeholder="输入权限标识" clearable />
        </ElFormItem>
        <ElFormItem label="显示状态">
          <ElSelect fit-input-width v-model="filterForm.isShow" placeholder="请选择" clearable>
            <ElOption
              v-for="o in menuShowOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 perm:menu:* 按钮权限显隐 -->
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
          menu="permission"
          sub-page="perm_menu"
          sub-module="menu_list"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          row-key="id"
          :tree-props="{ children: 'children' }"
          :default-expand-all="isExpanded"
          :tag-maps="menuTagMaps"
          :action-width="260"
          height="100%"
          empty-text="暂无菜单数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 图标列：按图标名渲染 Element Plus 图标组件，无匹配回退文本 -->
          <template #col:icon="{ row }">
            <ElIcon v-if="getIconComponent((row as MenuItem).icon)" :size="18">
              <component :is="getIconComponent((row as MenuItem).icon)" />
            </ElIcon>
            <span v-else-if="(row as MenuItem).icon">{{ (row as MenuItem).icon }}</span>
          </template>
          <!-- 显示列：开关切换菜单显隐，失败回滚；无编辑权限时只读 -->
          <template #col:isShow="{ row }">
            <ElSwitch
              :disabled="!can('edit')"
              :model-value="normalizeBinarySwitchValue((row as MenuItem).isShow)"
              :active-value="1"
              :inactive-value="0"
              @update:model-value="(val) => handleToggleShow(row as MenuItem, val)"
            />
          </template>
          <!-- 操作列：树形每行新增子菜单/编辑/操作日志/删除，不参与编排；无任一行内权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton v-if="can('add')" link type="primary" @click="handleAdd((row as MenuItem).id)"
              >新增</ElButton
            >
            <ElButton v-if="can('edit')" link type="primary" @click="handleEdit(row as MenuItem)"
              >编辑</ElButton
            >
            <ElButton v-if="can('delete')" link type="danger" @click="handleDelete(row as MenuItem)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="menu"
              :entity-id="(row as MenuItem).id"
            />
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <!-- 新增/编辑对话框 -->
    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="1600px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="菜单类型" prop="type">
          <ElRadioGroup v-model="form.type">
            <ElRadio v-for="o in menuTypeFormOptions(form.type)" :key="o.value" :value="o.value">{{
              o.label
            }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="菜单名称" prop="name">
          <ElInput v-model="form.name" placeholder="请输入菜单名称" />
        </ElFormItem>
        <ElFormItem label="上级菜单">
          <ElTreeSelect
            filterable
            v-model="form.parentId"
            :data="menuTreeOptions"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择上级菜单"
            clearable
            check-strictly
            :render-after-expand="false"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem v-if="form.type !== 2" label="路由路径">
          <ElInput v-model="form.router" placeholder="请输入路由路径" />
        </ElFormItem>
        <ElFormItem v-if="form.type === 1" label="组件路径">
          <ElInput v-model="form.viewPath" placeholder="请输入组件路径" />
        </ElFormItem>
        <ElFormItem v-if="form.type !== 2" label="菜单图标">
          <ElInput v-model="form.icon" placeholder="请输入图标名称" />
        </ElFormItem>
        <ElFormItem label="权限标识">
          <ElInput v-model="form.perms" placeholder="请输入权限标识（如：sys:menu:list）" />
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInputNumber v-model="form.orderNum" :min="0" :max="9999" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="是否显示">
          <ElRadioGroup v-model="form.isShow">
            <ElRadio
              v-for="o in menuShowFormOptions(form.isShow)"
              :key="o.value"
              :value="o.value"
              >{{ o.label }}</ElRadio
            >
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem v-if="form.type === 1" label="缓存">
          <ElRadioGroup v-model="form.keepAlive">
            <ElRadio
              v-for="o in menuKeepAliveFormOptions(form.keepAlive)"
              :key="o.value"
              :value="o.value"
              >{{ o.label }}</ElRadio
            >
          </ElRadioGroup>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import * as Icons from '@element-plus/icons-vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { getMenuTree, addMenu, updateMenu, deleteMenu, updateMenuStatus } from '@/api/permission'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useMenuExport } from './exportConfig'
  import { applyMenuFilters, flattenMenus, type MenuItem } from './filterUtils'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { normalizeBinarySwitchValue } from '@/utils/switchValue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'PermissionMenu' })

  // 按钮权限：perm:menu:{动作}，超管由 hasAuth 内部放行；显示开关归 edit
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`perm:menu:${action}`)
  const hasAnyRowAction = computed(() => ['add', 'edit', 'delete', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('permission-menu')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 菜单类型、是否显示、缓存选项与名称取字典；筛选用 options（只含启用项），
  // 表单用 optionsWithCurrent（补回当前值对应的已停用项，编辑存量记录时照常回显）
  const {
    options: menuTypeOptions,
    optionsWithCurrent: menuTypeFormOptions,
    labelMap: menuTypeLabels
  } = useDictOptions('menu_type')
  const { options: menuShowOptions, optionsWithCurrent: menuShowFormOptions } =
    useDictOptions('menu_show')
  const { optionsWithCurrent: menuKeepAliveFormOptions } = useDictOptions('menu_keep_alive')

  // 菜单类型标签配色（注入 DynamicTable 的 tag 列渲染，沿用原目录/菜单/按钮三色；文案读字典，原文兜底）
  const menuTagMaps = computed(() => ({
    type: {
      '0': { tagType: 'warning' as const, label: menuTypeLabels.value['0'] || '目录' },
      '1': { tagType: 'success' as const, label: menuTypeLabels.value['1'] || '菜单' },
      '2': { tagType: 'info' as const, label: menuTypeLabels.value['2'] || '按钮' }
    }
  }))

  // 按图标名取 Element Plus 图标组件，无匹配返回 null（图标列渲染用）
  const getIconComponent = (iconName?: string | null) => {
    if (!iconName) return null
    return Icons[iconName as keyof typeof Icons] ?? null
  }

  const filterForm = reactive({
    keyword: '',
    type: undefined as number | undefined,
    perms: '',
    isShow: undefined as number | undefined
  })

  const loading = ref(false)
  const tableData = ref<MenuItem[]>([])

  const isExpanded = ref(true)
  const tableRef = ref()

  const dialogVisible = ref(false)
  const dialogTitle = ref('')
  const formRef = ref<FormInstance>()
  const form = reactive({
    id: undefined as number | undefined,
    type: 1 as number,
    name: '',
    parentId: undefined as number | undefined,
    router: '',
    viewPath: '',
    icon: '',
    perms: '',
    orderNum: 0,
    isShow: 1,
    keepAlive: 1
  })

  const formRules: FormRules = {
    type: [{ required: true, message: '请选择菜单类型', trigger: 'change' }],
    name: [{ required: true, message: '请输入菜单名称', trigger: 'blur' }]
  }
  const menuTreeOptions = computed(() => {
    const filterButtons = (menus: MenuItem[]): MenuItem[] => {
      return menus
        .filter((menu) => menu.type !== 2)
        .map((menu) => ({
          ...menu,
          children: menu.children ? filterButtons(menu.children) : undefined
        }))
    }
    return filterButtons(tableData.value)
  })

  const normalizeMenuStatuses = (menus: MenuItem[]): MenuItem[] =>
    menus.map((menu) => ({
      ...menu,
      isShow: normalizeBinarySwitchValue(menu.isShow),
      children: menu.children ? normalizeMenuStatuses(menu.children) : menu.children
    }))

  const fetchMenuList = async () => {
    loading.value = true
    try {
      const { data } = await getMenuTree()
      tableData.value = applyMenuFilters(normalizeMenuStatuses(data || []), filterForm)
    } catch {
      ElMessage.error('获取菜单列表失败')
    } finally {
      loading.value = false
    }
  }

  const handleSearch = () => {
    fetchMenuList()
  }

  /** 重置筛选并重新查询 */
  const handleReset = () => {
    Object.assign(filterForm, {
      keyword: '',
      type: undefined,
      perms: '',
      isShow: undefined
    })
    handleSearch()
  }

  // 导出：主表列与列表列一致,按当前筛选拉全量菜单树拍平
  const { exporting, handleExport } = useMenuExport(
    async () => {
      const { data } = await getMenuTree()
      // 复用列表同一套筛选逻辑，避免导出漏应用部分筛选条件
      return flattenMenus(applyMenuFilters(data || [], filterForm)) as unknown as Record<
        string,
        unknown
      >[]
    },
    listColumns,
    hiddenCodes,
    menuTagMaps
  )

  // 展开/折叠切换：更新 default-expand-all 值后触发引擎整表重渲染读取新值
  const toggleExpand = () => {
    isExpanded.value = !isExpanded.value
    tableRef.value?.toggleTreeExpand()
  }
  const handleAdd = (parentId?: number) => {
    dialogTitle.value = '新增菜单'
    form.parentId = parentId
    dialogVisible.value = true
  }

  const handleEdit = (row: MenuItem) => {
    dialogTitle.value = '编辑菜单'
    Object.assign(form, {
      id: row.id,
      type: row.type,
      name: row.name,
      parentId: row.parentId ?? undefined,
      router: row.router || '',
      viewPath: row.viewPath || '',
      icon: row.icon || '',
      perms: row.perms || '',
      orderNum: row.orderNum,
      isShow: row.isShow,
      keepAlive: row.keepAlive
    })
    dialogVisible.value = true
  }

  const handleDelete = async (row: MenuItem) => {
    try {
      await ElMessageBox.confirm('确定要删除该菜单吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
      await deleteMenu(row.id)
      ElMessage.success('删除成功')
      fetchMenuList()
    } catch (error: any) {
      if (error !== 'cancel') {
        ElMessage.error(error.message || '删除失败')
      }
    }
  }

  const handleStatusChange = async (row: MenuItem) => {
    try {
      const isShow = normalizeBinarySwitchValue(row.isShow)
      row.isShow = isShow
      await updateMenuStatus(row.id, isShow)
      ElMessage.success('状态更新成功')
    } catch {
      ElMessage.error('状态更新失败')
      row.isShow = row.isShow === 1 ? 0 : 1
    }
  }

  // 显示列开关切换：先写回行值再提交，失败由 handleStatusChange 回滚
  const handleToggleShow = (row: MenuItem, val: number | string | boolean) => {
    row.isShow = normalizeBinarySwitchValue(val)
    handleStatusChange(row)
  }

  const handleSubmit = async () => {
    if (!formRef.value) return
    await formRef.value.validate(async (valid) => {
      if (valid) {
        try {
          const data = {
            name: form.name,
            type: form.type,
            parentId: form.parentId,
            router: form.router || undefined,
            viewPath: form.viewPath || undefined,
            icon: form.icon || undefined,
            perms: form.perms || undefined,
            orderNum: form.orderNum,
            isShow: form.isShow,
            keepAlive: form.keepAlive
          }
          if (form.id) {
            await updateMenu({ id: form.id, ...data })
          } else {
            await addMenu(data)
          }
          ElMessage.success(form.id ? '更新成功' : '新增成功')
          dialogVisible.value = false
          fetchMenuList()
        } catch {
          // 不在此处弹错：request 层已按 showErrorMessage 的默认值弹过一次带原因的提示
          // （见 utils/http/index.ts 的 mock catch 分支），这里再弹会出现两条重复提示。
          // try 块内只有接口调用，表单校验失败走的是 validate 的 valid=false 分支，到不了这里
        }
      }
    })
  }

  const resetForm = () => {
    formRef.value?.resetFields()
    Object.assign(form, {
      id: undefined,
      type: 1,
      name: '',
      parentId: undefined,
      router: '',
      viewPath: '',
      icon: '',
      perms: '',
      orderNum: 0,
      isShow: 1,
      keepAlive: 1
    })
  }

  onMounted(() => {
    fetchMenuList()
  })
</script>

<style lang="scss" scoped>
  .permission-menu {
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
    }

    .iconfont-sys {
      font-size: 18px;
    }
  }
</style>
