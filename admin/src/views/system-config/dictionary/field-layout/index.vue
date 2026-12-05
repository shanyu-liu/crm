<!-- 页面字段编排（可视化表单设计器）：选定 菜单/子页面/子模块 后，
     左「已有字段库」拖入中间「表单画布」即把已有字段绑定到该位置，点选字段在右「属性面板」配置，画布内拖拽调整顺序 -->
<template>
  <div class="designer-page">
    <!-- 顶部：返回 + 位置选择 -->
    <div class="page-head">
      <div class="head-left">
        <ElButton :icon="ArrowLeft" @click="handleBack">返回数据字典</ElButton>
        <span class="page-title">页面字段编排</span>
        <span class="page-sub"
          >从左侧字段库拖入即绑定到该位置，点选字段配置属性，实时预览录入形态</span
        >
      </div>
      <!-- 位置选择器：Popover + ElTree，父节点点整行展开（不置灰），仅叶子（具体页面位置）可选，可搜索 -->
      <ElPopover
        v-model:visible="pickerVisible"
        placement="bottom-end"
        :width="320"
        trigger="click"
        popper-class="location-popover"
      >
        <template #reference>
          <div class="location-trigger" :class="{ 'is-active': pickerVisible }">
            <span :class="['trigger-text', { 'is-placeholder': !locationLabel }]">
              {{ locationLabel || '请选择页面位置' }}
            </span>
            <ElIcon v-if="locationLabel" class="trigger-clear" @click.stop="clearLocation">
              <CircleClose />
            </ElIcon>
            <ElIcon class="trigger-arrow" :class="{ 'is-reverse': pickerVisible }">
              <ArrowDown />
            </ElIcon>
          </div>
        </template>
        <ElInput
          v-model="locationFilter"
          placeholder="搜索页面位置"
          :prefix-icon="Search"
          clearable
          size="small"
          class="location-search"
        />
        <ElTree
          ref="locationTreeRef"
          :data="locationTree"
          :props="{ label: 'label', children: 'children' }"
          node-key="key"
          :filter-node-method="filterLocationNode"
          :expand-on-click-node="true"
          :highlight-current="true"
          :current-node-key="locationKey"
          class="location-tree"
          @node-click="handleNodeClick"
        />
      </ElPopover>
    </div>

    <!-- 主体：三栏（已有字段库 / 画布 / 属性面板） -->
    <div v-if="isLocationReady" class="designer-body">
      <!-- 左：已有字段库（表单/列表两模式共用，作为字段来源） -->
      <FieldSourcePanel
        :fields="referableFields"
        :extra-fields="outOfPoolFields"
        :bound-codes="boundCodes"
      />

      <!-- 中+右：表单模式（现有表单画布 + 字段属性面板） -->
      <template v-if="!isListMode">
        <!-- 中：表单画布 -->
        <section class="canvas-panel" v-loading="loading">
          <div class="panel-head">
            <span class="panel-title">表单画布</span>
            <span class="panel-count">已绑定 {{ canvasFields.length }} 个字段</span>
            <span class="panel-hint">从左侧拖入字段，点选配置，拖动排序</span>
            <ElButton :icon="Plus" size="small" @click="handleAddGroup"> 新增分组 </ElButton>
            <ElButton class="linkage-btn" :icon="Share" size="small" @click="linkageVisible = true">
              联动规则
            </ElButton>
          </div>
          <!-- 画布纸张：复用真实业务页面的动态表单渲染器（design 态），与真实页面像素级一致 -->
          <div class="canvas-scroll">
            <div class="canvas-form">
              <DynamicFormRenderer
                v-model:fields="canvasFields"
                mode="design"
                :context="designContext"
                :group="canvasGroup"
                :selected-id="selectedId"
                @add="handleAddField"
                @sort="handleSort"
                @select="handleSelect"
                @remove="handleRemove"
              />
            </div>
          </div>
        </section>

        <!-- 右：属性面板 -->
        <FieldPropertyPanel
          :field="selectedField"
          @save-field="handleSaveField"
          @save-placement="handleSavePlacement"
          @save-container="handleSaveContainer"
          @manage-options="handleManageOptions"
        />
      </template>

      <!-- 中+右：列表模式（列表列编排器，自带列清单画布 + 列属性面板） -->
      <ListColumnDesigner
        v-else
        ref="columnDesignerRef"
        :location="currentLocation"
        @loaded="canvasFields = $event"
      />
    </div>

    <!-- 未选位置引导态 -->
    <ElEmpty v-else :image-size="100" description="请先在上方选择一个页面位置" />

    <!-- 字段联动规则抽屉：管理当前位置的显隐/必填联动 -->
    <LinkageRuleDrawer
      v-model:visible="linkageVisible"
      :location="currentLocation"
      :fields="canvasFields"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted, onActivated, watch } from 'vue'
  import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
  import { ElMessage, ElMessageBox, ElTree } from 'element-plus'
  import { ArrowLeft, Share, ArrowDown, CircleClose, Search, Plus } from '@element-plus/icons-vue'
  import {
    getPlacementCatalog,
    getFieldsByPlacement,
    getDictDefinitionList,
    addFieldPlacement,
    deleteFieldPlacement,
    sortFieldPlacements,
    updateDictDefinition,
    updateFieldPlacement,
    type PlacementNode,
    type PlacementFieldItem,
    type FieldValidation,
    type DictDefinition
  } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { fieldCodesForPlacement, supportsPlacementField } from '@/config/placementFieldSupport'
  import FieldSourcePanel from '../components/FieldSourcePanel.vue'
  import FieldPropertyPanel from '../components/FieldPropertyPanel.vue'
  import LinkageRuleDrawer from '../components/LinkageRuleDrawer.vue'
  import DynamicFormRenderer from '@/components/DynamicForm/DynamicFormRenderer.vue'
  import ListColumnDesigner from './ListColumnDesigner.vue'
  import { getOutOfPoolFields, getReferableFields } from './fieldSource'
  import type { FieldControlContext } from '@/components/DynamicForm/DynamicFieldControl.vue'

  defineOptions({ name: 'DictFieldLayout' })

  const router = useRouter()
  const route = useRoute()

  // 位置目录（菜单→子页面→子模块）
  const catalog = ref<PlacementNode[]>([])

  // 位置选择器：Popover 显隐、搜索关键词、树实例、当前选中叶子 key（全路径）
  const pickerVisible = ref(false)
  const locationFilter = ref('')
  const locationTreeRef = ref<InstanceType<typeof ElTree>>()
  const locationKey = ref<string>('')

  // 当前选中位置路径 [menu, subPage, subModule]，由 locationKey 派生
  const path = ref<string[]>([])

  /** 位置树节点：在目录基础上派生唯一 key（全路径），保证跨分支唯一 */
  interface LocationTreeNode {
    key: string
    label: string
    isLeaf: boolean
    children?: LocationTreeNode[]
  }

  /** 递归把位置目录转成树数据：key 用全路径保证唯一，isLeaf 标记具体页面位置 */
  function toTreeNodes(nodes: PlacementNode[], prefix: string[]): LocationTreeNode[] {
    return nodes.map((n) => {
      const trail = [...prefix, n.value]
      const children = n.children?.length ? toTreeNodes(n.children, trail) : undefined
      return { key: trail.join('/'), label: n.label, isLeaf: !children, children }
    })
  }

  const locationTree = computed<LocationTreeNode[]>(() => toTreeNodes(catalog.value, []))

  // 触发器显示的已选位置全名（菜单/子页面/子模块），未选为空
  const locationLabel = computed(() => {
    if (path.value.length !== 3) return ''
    const { menuName, subPageName, subModuleName } = resolveLocation()
    return `${menuName} / ${subPageName} / ${subModuleName}`
  })

  /** 树搜索过滤：按节点 label 命中 */
  function filterLocationNode(value: string, data: Record<string, any>) {
    if (!value) return true
    return String(data.label || '').includes(value)
  }

  // 列表列编排器实例：切换 / 清空位置、离开页面前检查是否有未保存的列配置
  const columnDesignerRef = ref<InstanceType<typeof ListColumnDesigner>>()

  /** 列表列有未保存改动时先确认放弃；返回 true 表示可以继续 */
  async function confirmLeaveDraft() {
    const designer = columnDesignerRef.value
    if (!designer) return true
    return designer.confirmDiscard()
  }

  /** 点击树节点：父节点仅展开（ElTree 自动处理），叶子才选中并关闭浮层 */
  async function handleNodeClick(data: LocationTreeNode) {
    if (!data.isLeaf || data.key === locationKey.value) {
      if (data.isLeaf) pickerVisible.value = false
      return
    }
    pickerVisible.value = false
    if (!(await confirmLeaveDraft())) {
      // 用户选择继续编辑：树的高亮退回当前位置
      locationTreeRef.value?.setCurrentKey(locationKey.value || undefined)
      return
    }
    locationKey.value = data.key
    path.value = data.key.split('/')
    handlePathChange()
  }

  /** 清空已选位置 */
  async function clearLocation() {
    if (!(await confirmLeaveDraft())) return
    locationKey.value = ''
    path.value = []
    handlePathChange()
  }

  // 搜索关键词变化时驱动树过滤
  watch(locationFilter, (val) => {
    locationTreeRef.value?.filter(val)
  })
  // 画布：已绑定到该位置的字段
  const canvasFields = ref<PlacementFieldItem[]>([])
  // 当前选中的画布字段 id
  const selectedId = ref<number | null>(null)
  const loading = ref(false)
  let dataRequest = 0

  // 联动规则抽屉
  const linkageVisible = ref(false)

  // 全量启用字典分类（供左侧已有字段库陈列），拉取一次缓存
  const allDefinitions = ref<DictDefinition[]>([])

  // 画布拖拽分组：接收控件库 clone 进来的项，自身支持内部排序
  const canvasGroup = { name: 'form-widget', pull: false, put: true }

  // 三级路径齐全才视为选定了具体位置
  const isLocationReady = computed(() => path.value.length === 3)

  // 当前叶子位置类型：list 列表位置画「列表列编排器」，缺省 form 画表单（向后兼容）
  const isListMode = computed(() => {
    const [menu, subPage, subModule] = path.value
    const menuNode = catalog.value.find((n) => n.value === menu)
    const subPageNode = menuNode?.children?.find((n) => n.value === subPage)
    const leaf = subPageNode?.children?.find((n) => n.value === subModule)
    return leaf?.nodeKind === 'list'
  })

  // 当前选中字段对象
  const selectedField = computed(
    () => canvasFields.value.find((f) => f.id === selectedId.value) || null
  )

  // 左侧已有字段库：全量启用字段（已绑定的在库内置灰，不从列表剔除）
  const referableFields = computed(() => {
    const location = resolveLocation()
    const supported = fieldCodesForPlacement(location)
    return getReferableFields(
      allDefinitions.value,
      location.menu,
      location.subPage,
      location.subModule,
      supported,
      // 已绑定 / 已配置的字段（含以前从池外拖入的）并进字段库，不输入关键字也能看到「已添加」
      isListMode.value
        ? canvasFields.value
            .filter((field) => field.nodeType === 'column')
            .map((field) => ({
              dictCode: field.dictCode,
              dictName: field.columnLabel || field.dictName,
              fieldType: field.fieldType
            }))
        : canvasFields.value
            .filter((field) => (field.nodeType || 'field') === 'field' && field.dictCode)
            .map((field) => ({
              dictCode: field.dictCode,
              dictName: field.dictName,
              fieldType: field.fieldType
            }))
    )
  })
  // 池外字段：平时不显示，只在字段库输入关键词时一起搜索，并标记「池外」提示可能无数据
  const outOfPoolFields = computed(() => {
    const location = resolveLocation()
    return getOutOfPoolFields(
      allDefinitions.value,
      location.menu,
      location.subPage,
      location.subModule,
      referableFields.value,
      fieldCodesForPlacement(location)
    )
  })
  // 已绑定到当前位置的字段编码（供左侧库标注「已添加」）
  const boundCodes = computed(() =>
    canvasFields.value.filter((f) => f.dictCode).map((f) => f.dictCode)
  )

  // 画布预览的数据源：选项类字段用控件内置占位示例即可，画布不落库，保持轻量
  const designContext = computed<FieldControlContext>(() => ({}))

  /** 根据级联路径解析各级显示名，供新增绑定/分类时携带位置六字段 */
  function resolveLocation() {
    const [menu, subPage, subModule] = path.value
    const menuNode = catalog.value.find((n) => n.value === menu)
    const subPageNode = menuNode?.children?.find((n) => n.value === subPage)
    const subModuleNode = subPageNode?.children?.find((n) => n.value === subModule)
    return {
      menu,
      menuName: menuNode?.label || '',
      subPage,
      subPageName: subPageNode?.label || '',
      subModule,
      subModuleName: subModuleNode?.label || ''
    }
  }

  // 当前位置的稳定引用：只在 path / catalog 变化时重算。
  // 模板里直接调用 resolveLocation() 会每次渲染生成新对象，子组件按引用侦听时会被误判为位置变化
  const currentLocation = computed(() => resolveLocation())

  /** 加载位置目录（仅首次） */
  async function loadCatalog() {
    if (catalog.value.length) return
    try {
      const { data } = await getPlacementCatalog()
      catalog.value = data || []
    } catch (error: any) {
      catalog.value = []
      ElMessage.error(error.message || '获取位置目录失败')
    }
  }

  /**
   * 按 URL 参数预选位置：数据字典页「去编排」跳转时带上三级位置编码，
   * 免去进页后再手选一遍。三级不齐或校验不过则不预选，退回手选流程。
   */
  async function applyQueryLocation() {
    const { menu, subPage, subModule } = route.query
    if (typeof menu !== 'string' || typeof subPage !== 'string' || typeof subModule !== 'string') {
      return
    }
    if (!menu || !subPage || !subModule) return
    // 校验该位置在目录中真实存在，避免脏参数把页面带进空位置状态
    const menuNode = catalog.value.find((m) => m.value === menu)
    const pageNode = menuNode?.children?.find((p) => p.value === subPage)
    const modNode = pageNode?.children?.find((s) => s.value === subModule)
    if (!modNode) return
    const key = [menu, subPage, subModule].join('/')
    // 已在该位置：不重复切换（页面缓存后再次激活、同一位置再点「去编排」都会走到这里）
    if (key === locationKey.value) return
    if (!(await confirmLeaveDraft())) return
    locationKey.value = key
    path.value = [menu, subPage, subModule]
    handlePathChange()
  }

  /** 分页逐页拉取全部字段定义（按 total 翻页，不设条数上限） */
  function loadAllDefinitions(): Promise<DictDefinition[]> {
    return fetchAllPages((p) => getDictDefinitionList(p))
  }

  /** 加载当前位置的已绑定字段（画布）与全量启用字段（引用弹窗用） */
  async function fetchData() {
    const requestId = ++dataRequest
    if (!isLocationReady.value) {
      canvasFields.value = []
      allDefinitions.value = []
      loading.value = false
      return
    }
    const [menu, subPage, subModule] = path.value
    loading.value = true
    try {
      const [boundRes, all] = await Promise.all([
        isListMode.value ? null : getFieldsByPlacement({ menu, subPage, subModule }),
        loadAllDefinitions()
      ])
      if (requestId !== dataRequest) return
      if (boundRes) canvasFields.value = boundRes.data?.list || []
      allDefinitions.value = all
      // 选中项若已不在画布则清空选中
      if (!canvasFields.value.some((f) => f.id === selectedId.value)) selectedId.value = null
    } catch (error: any) {
      if (requestId === dataRequest) ElMessage.error(error.message || '获取字段数据失败')
    } finally {
      if (requestId === dataRequest) loading.value = false
    }
  }

  /**
   * 画布节点的稳定排序键：字段用 dictCode（唯一），容器无 dictCode 用 id 派生键。
   * 容器 dictCode 为空，若直接用 dictCode 排序会与其他空 dictCode 冲突，故单独派生。
   */
  function nodeKey(f: any): string {
    return f?.dictCode ? f.dictCode : `__id_${f?.id}`
  }

  /** 按期望的节点键顺序重排画布并批量保存（落点位置生效，兼容字段与容器混排） */
  async function persistOrder(desiredKeys: string[]) {
    canvasFields.value.sort(
      (a, b) => desiredKeys.indexOf(nodeKey(a)) - desiredKeys.indexOf(nodeKey(b))
    )
    const orders = canvasFields.value.map((f, index) => ({ id: f.id, orderNum: index + 1 }))
    await sortFieldPlacements(orders)
  }

  /**
   * 从左侧已有字段库拖入画布 = 把该字段绑定到当前位置（不新建字典分类）
   * 拖入项携带 dictCode 引用标记，落点位置即字段顺序
   */
  async function handleAddField(e: { newIndex?: number }) {
    // newIndex 缺失（边缘场景）：克隆项可能已被塞入画布，刷新还原避免遗留幽灵节点
    if (e.newIndex == null) {
      await fetchData()
      return
    }
    const raw = canvasFields.value[e.newIndex] as any
    const dictCode: string | undefined = raw?.dictCode
    // 无 dictCode 视为异常拖入，刷新还原画布
    if (!dictCode) {
      await fetchData()
      return
    }
    if (!supportsPlacementField(resolveLocation(), dictCode)) {
      ElMessage.warning('该位置不支持该字段，无法绑定')
      await fetchData()
      return
    }
    // 重复绑定守卫：同 dictCode 已在画布（除刚拖入项外仍有同码项），撤销此次拖入
    if (canvasFields.value.filter((f: any) => f.dictCode === dictCode).length > 1) {
      ElMessage.warning('该字段已绑定到当前位置')
      await fetchData()
      return
    }
    // 记录落点后的期望顺序（含刚拖入项），绑定成功后据此重排。
    // 拖入项已携带真实 dictCode，nodeKey 可直接取得稳定键。
    const desiredKeys = canvasFields.value.map((f: any) => nodeKey(f))
    loading.value = true
    // 绑定是否成功：绑定本身失败与后续重排失败区分提示
    let bindingSucceeded = false
    try {
      // 只建位置绑定，把已有字段绑定到当前位置
      await addFieldPlacement({ dictCode, ...resolveLocation() })
      bindingSucceeded = true
      // 绑定成功后的收尾（刷新+重排），失败仅提示排序未生效
      await fetchData()
      await persistOrder(desiredKeys)
      // 自动选中新绑定字段，方便立即配置
      selectedId.value = canvasFields.value.find((f) => f.dictCode === dictCode)?.id ?? null
      ElMessage.success('已绑定字段到该位置')
    } catch (error: any) {
      if (!bindingSucceeded) {
        ElMessage.error(error.message || '绑定字段失败')
      } else {
        // 绑定已成功，仅重排/刷新出错：字段已落位，仅提示排序未生效
        ElMessage.warning('字段已绑定，但排序未生效，可手动拖动调整')
      }
      await fetchData()
    } finally {
      loading.value = false
    }
  }

  /** 新增分组：在当前位置末尾建一个分组标题容器节点，建好后选中便于改标题 */
  async function handleAddGroup() {
    loading.value = true
    try {
      const { data } = await addFieldPlacement({
        dictCode: '',
        nodeType: 'group',
        title: '新分组',
        ...resolveLocation()
      })
      await fetchData()
      selectedId.value = data?.id ?? null
      ElMessage.success('已新增分组')
    } catch (error: any) {
      ElMessage.error(error.message || '新增分组失败')
    } finally {
      loading.value = false
    }
  }

  /** 点选画布字段/容器 */
  function handleSelect(row: PlacementFieldItem) {
    selectedId.value = row.id
  }

  /** 移除字段 = 解除该字段在当前位置的绑定 */
  async function handleRemove(row: PlacementFieldItem) {
    try {
      await ElMessageBox.confirm(
        `确定移除字段「${row.dictName}」吗？仅解除其在当前位置的绑定，字段定义保留`,
        '提示',
        { type: 'warning' }
      )
    } catch {
      // 用户取消确认，直接返回，不触发任何请求
      return
    }
    loading.value = true
    try {
      await deleteFieldPlacement(row.id)
      if (selectedId.value === row.id) selectedId.value = null
      ElMessage.success('已移除字段')
    } catch (error: any) {
      ElMessage.error(error.message || '移除失败')
    } finally {
      await fetchData()
      loading.value = false
    }
  }

  /** 保存字段属性（字典分类层：标题/提示语/默认值） */
  async function handleSaveField(payload: {
    defId: number | null
    dictCode: string
    dictName: string
    placeholder: string
    defaultValue: PlacementFieldItem['defaultValue']
    validation: FieldValidation | null
  }) {
    // 用位置项自带的 defId 定位定义。此前按 dictCode 在 allDefinitions 里反查有两个坑：
    // 一是 dictCode 不唯一（status/name 等跨模块复用），会改到别模块的同名定义；
    // 二是 allDefinitions 曾只取前 200 条（现已分页取全量），按 defId 定位仍是唯一可靠口径
    if (!payload.defId) {
      ElMessage.error('该字段缺少字典分类关联，无法保存')
      return
    }
    try {
      await updateDictDefinition({
        id: payload.defId,
        dictName: payload.dictName,
        placeholder: payload.placeholder,
        defaultValue: payload.defaultValue,
        validation: payload.validation
      })
      // 局部更新画布字段展示，避免整表刷新丢失选中。
      // 同一定义可被本位置多次绑定，按 defId 全量更新而非只改首个命中
      canvasFields.value
        .filter((f) => f.defId === payload.defId)
        .forEach((f) => {
          f.dictName = payload.dictName
          f.placeholder = payload.placeholder
          f.defaultValue = payload.defaultValue
          f.validation = payload.validation
        })
      // 同步引用弹窗的字段名（该列表可能未包含此定义，命中才更新）
      const listed = allDefinitions.value.find((d) => d.id === payload.defId)
      if (listed) listed.dictName = payload.dictName
      ElMessage.success('已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存字段属性失败')
    }
  }

  /** 保存位置属性（位置绑定层：必填 + 占列宽度） */
  async function handleSavePlacement(payload: { id: number; required: number; colSpan: number }) {
    try {
      await updateFieldPlacement(payload)
      const field = canvasFields.value.find((f) => f.id === payload.id)
      if (field) {
        field.required = payload.required
        field.colSpan = payload.colSpan
      }
      ElMessage.success('已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存字段布局失败')
    }
  }

  /** 保存容器属性（位置绑定层：分组标题） */
  async function handleSaveContainer(payload: { id: number; title: string }) {
    try {
      await updateFieldPlacement(payload)
      const node = canvasFields.value.find((f) => f.id === payload.id)
      if (node) node.title = payload.title
      ElMessage.success('已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存分组标题失败')
    }
  }

  /** 打开选项管理：一期跳回字典页维护该字段的字典项 */
  function handleManageOptions(f: PlacementFieldItem) {
    ElMessage.info(`请在「数据字典」中选择「${f.dictName}」维护其选项`)
  }

  /** 画布内拖拽调整顺序 = 批量保存显示顺序 */
  async function handleSort() {
    const orders = canvasFields.value.map((f, index) => ({ id: f.id, orderNum: index + 1 }))
    loading.value = true
    try {
      await sortFieldPlacements(orders)
      ElMessage.success('字段顺序已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存排序失败')
      await fetchData()
    } finally {
      loading.value = false
    }
  }

  /** 位置切换后重新拉取字段 */
  function handlePathChange() {
    selectedId.value = null
    canvasFields.value = []
    fetchData()
  }

  /** 返回数据字典页 */
  function handleBack() {
    router.push({ name: 'SystemConfigDictionary' })
  }

  // 离开页面（返回数据字典、切菜单）前，列表列有未保存改动时先确认
  onBeforeRouteLeave(() => confirmLeaveDraft())

  onMounted(async () => {
    await loadCatalog()
    applyQueryLocation()
  })

  // 页面被缓存（keepAlive）后再次进入：onMounted 不会再跑，按 URL 参数重新预选位置。
  // 首次挂载时目录还没加载完，交给 onMounted 处理
  onActivated(() => {
    if (catalog.value.length) applyQueryLocation()
  })
</script>

<style scoped src="./field-layout.scss"></style>

<!-- 位置选择浮层：Popover 内容 teleport 到 body，需非 scoped 样式 -->
<style lang="scss">
  .location-popover {
    .location-search {
      margin-bottom: 8px;
    }

    // 树区限高滚动，层级再多也不撑爆浮层
    .location-tree {
      max-height: 320px;
      overflow-y: auto;
    }
  }
</style>
