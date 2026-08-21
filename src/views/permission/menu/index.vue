<template>
  <div class="permission-menu">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="菜单名称">
          <ElInput v-model="filterForm.keyword" placeholder="输入菜单名称" clearable />
        </ElFormItem>
        <ElFormItem label="菜单类型">
          <ElSelect fit-input-width filterable v-model="filterForm.type" placeholder="请选择" clearable>
            <ElOption label="目录" :value="0" />
            <ElOption label="菜单" :value="1" />
            <ElOption label="按钮" :value="2" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="权限标识">
          <ElInput v-model="filterForm.perms" placeholder="输入权限标识" clearable />
        </ElFormItem>
        <ElFormItem label="显示状态">
          <ElSelect fit-input-width v-model="filterForm.isShow" placeholder="请选择" clearable>
            <ElOption label="显示" :value="1" />
            <ElOption label="隐藏" :value="0" />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton @click="toggleExpand">{{ isExpanded ? '折叠' : '展开' }}</ElButton>
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd()">新增</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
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
          <!-- 显示列：开关切换菜单显隐，失败回滚 -->
          <template #col:isShow="{ row }">
            <ElSwitch
              :model-value="(row as MenuItem).isShow"
              :active-value="1"
              :inactive-value="0"
              @update:model-value="(val) => handleToggleShow(row as MenuItem, val)"
            />
          </template>
          <!-- 操作列：树形每行新增子菜单/编辑/操作日志/删除，不参与编排 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleAdd((row as MenuItem).id)">新增</ElButton>
            <ElButton link type="primary" @click="handleEdit(row as MenuItem)">编辑</ElButton>
            <AuditLogButton entity-type="menu" :entity-id="(row as MenuItem).id" />
            <ElButton link type="danger" @click="handleDelete(row as MenuItem)">删除</ElButton>
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <!-- 新增/编辑对话框 -->
    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="960px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="菜单类型" prop="type">
          <ElRadioGroup v-model="form.type">
            <ElRadio :value="0">目录</ElRadio>
            <ElRadio :value="1">菜单</ElRadio>
            <ElRadio :value="2">按钮</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="菜单名称" prop="name">
          <ElInput v-model="form.name" placeholder="请输入菜单名称" />
        </ElFormItem>
        <ElFormItem label="上级菜单">
          <ElTreeSelect filterable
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
            <ElRadio :value="1">显示</ElRadio>
            <ElRadio :value="0">隐藏</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem v-if="form.type === 1" label="缓存">
          <ElRadioGroup v-model="form.keepAlive">
            <ElRadio :value="1">是</ElRadio>
            <ElRadio :value="0">否</ElRadio>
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
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'PermissionMenu' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('permission-menu')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 菜单类型标签配色（注入 DynamicTable 的 tag 列渲染，沿用原目录/菜单/按钮三色）
  const menuTagMaps = {
    type: {
      '0': { tagType: 'warning' as const, label: '目录' },
      '1': { tagType: 'success' as const, label: '菜单' },
      '2': { tagType: 'info' as const, label: '按钮' }
    }
  }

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

  const fetchMenuList = async () => {
    loading.value = true
    try {
      const { data } = await getMenuTree()
      tableData.value = applyMenuFilters(data || [], filterForm)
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

  // 导出：配置驱动主体列(跟随「权限管理/菜单信息」编排),按当前筛选拉全量菜单树拍平
  const { exporting, handleExport, loadExportColumns } = useMenuExport(async () => {
    const { data } = await getMenuTree()
    // 复用列表同一套筛选逻辑，避免导出漏应用部分筛选条件
    return flattenMenus(applyMenuFilters(data || [], filterForm)) as unknown as Record<
      string,
      unknown
    >[]
  })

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
      await updateMenuStatus(row.id, row.isShow)
      ElMessage.success('状态更新成功')
    } catch {
      ElMessage.error('状态更新失败')
      row.isShow = row.isShow === 1 ? 0 : 1
    }
  }

  // 显示列开关切换：先写回行值再提交，失败由 handleStatusChange 回滚
  const handleToggleShow = (row: MenuItem, val: number | string | boolean) => {
    row.isShow = Number(val)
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
          ElMessage.error('操作失败')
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
    loadExportColumns()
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
