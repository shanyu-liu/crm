<!-- 页面字段编排（可视化表单设计器）：选定 菜单/子页面/子模块 后，
     左「已有字段库」拖入中间「表单画布」即把已有字段绑定到该位置，点选字段在右「属性面板」配置，画布内拖拽调整顺序 -->
<template>
  <div class="designer-page">
    <!-- 顶部：返回 + 位置选择 -->
    <div class="page-head">
      <div class="head-left">
        <ElButton :icon="ArrowLeft" @click="handleBack">返回数据字典</ElButton>
        <span class="page-title">页面字段编排</span>
        <span class="page-sub">从左侧字段库拖入即绑定到该位置，点选字段配置属性，实时预览录入形态</span>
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
      <FieldSourcePanel :fields="referableFields" :bound-codes="boundCodes" />

      <!-- 中+右：表单模式（现有表单画布 + 字段属性面板） -->
      <template v-if="!isListMode">
      <!-- 中：表单画布 -->
      <section class="canvas-panel" v-loading="loading">
        <div class="panel-head">
          <span class="panel-title">表单画布</span>
          <span class="panel-count">已绑定 {{ canvasFields.length }} 个字段</span>
          <span class="panel-hint">从左侧拖入字段，点选配置，拖动排序</span>
          <ElButton
            class="linkage-btn"
            :icon="Share"
            size="small"
            @click="linkageVisible = true"
          >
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
      <ListColumnDesigner v-else :location="resolveLocation()" />
    </div>

    <!-- 未选位置引导态 -->
    <ElEmpty v-else :image-size="100" description="请先在上方选择一个页面位置" />

    <!-- 字段联动规则抽屉：管理当前位置的显隐/必填联动 -->
    <LinkageRuleDrawer
      v-model:visible="linkageVisible"
      :location="resolveLocation()"
      :fields="canvasFields"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox, ElTree } from 'element-plus'
  import { ArrowLeft, Share, ArrowDown, CircleClose, Search } from '@element-plus/icons-vue'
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
    type DictDefinition
  } from '@/api/dictionary'
  import FieldSourcePanel from '../components/FieldSourcePanel.vue'
  import FieldPropertyPanel from '../components/FieldPropertyPanel.vue'
  import LinkageRuleDrawer from '../components/LinkageRuleDrawer.vue'
  import DynamicFormRenderer from '@/components/DynamicForm/DynamicFormRenderer.vue'
  import ListColumnDesigner from './ListColumnDesigner.vue'
  import type { FieldControlContext } from '@/components/DynamicForm/DynamicFieldControl.vue'

  defineOptions({ name: 'DictFieldLayout' })

  const router = useRouter()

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

  /** 点击树节点：父节点仅展开（ElTree 自动处理），叶子才选中并关闭浮层 */
  function handleNodeClick(data: LocationTreeNode) {
    if (!data.isLeaf) return
    locationKey.value = data.key
    path.value = data.key.split('/')
    pickerVisible.value = false
    handlePathChange()
  }

  /** 清空已选位置 */
  function clearLocation() {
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
  const referableFields = computed(() => allDefinitions.value.filter((d) => d.status === 1))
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

  /** 加载当前位置的已绑定字段（画布）与全量启用字段（引用弹窗用） */
  async function fetchData() {
    if (!isLocationReady.value) {
      canvasFields.value = []
      allDefinitions.value = []
      return
    }
    const [menu, subPage, subModule] = path.value
    loading.value = true
    try {
      const [boundRes, allRes] = await Promise.all([
        getFieldsByPlacement({ menu, subPage, subModule }),
        getDictDefinitionList({ page: 1, pageSize: 200 })
      ])
      canvasFields.value = boundRes.data?.list || []
      allDefinitions.value = allRes.data?.list || []
      // 选中项若已不在画布则清空选中
      if (!canvasFields.value.some((f) => f.id === selectedId.value)) selectedId.value = null
    } catch (error: any) {
      ElMessage.error(error.message || '获取字段数据失败')
    } finally {
      loading.value = false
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
    } catch (cancel) {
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
    dictCode: string
    dictName: string
    placeholder: string
    defaultValue: PlacementFieldItem['defaultValue']
  }) {
    const target = allDefinitions.value.find((d) => d.dictCode === payload.dictCode)
    if (!target) return
    try {
      await updateDictDefinition({
        id: target.id,
        dictName: payload.dictName,
        placeholder: payload.placeholder,
        defaultValue: payload.defaultValue
      })
      // 局部更新画布字段展示，避免整表刷新丢失选中
      const field = canvasFields.value.find((f) => f.dictCode === payload.dictCode)
      if (field) {
        field.dictName = payload.dictName
        field.placeholder = payload.placeholder
        field.defaultValue = payload.defaultValue
      }
      target.dictName = payload.dictName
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
    fetchData()
  }

  /** 返回数据字典页 */
  function handleBack() {
    router.push({ name: 'SystemConfigDictionary' })
  }

  onMounted(loadCatalog)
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
