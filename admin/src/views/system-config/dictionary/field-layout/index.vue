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
      <!-- 位置选择器：仅叶子（具体页面位置）可选；切换 / 清空前先确认列表列未保存改动 -->
      <LocationPicker
        :catalog="catalog"
        :current-key="locationKey"
        :label="locationLabel"
        :before-change="confirmLeaveDraft"
        @change="handleLocationChange"
      />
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
            <!-- 新增分组归 edit，联动规则归 linkage；画布拖拽、属性保存由接口守卫按 edit 兜底 -->
            <ElButton v-if="can('edit')" :icon="Plus" size="small" @click="handleAddGroup">
              新增分组
            </ElButton>
            <ElButton
              v-if="can('linkage')"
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
          ref="propertyPanelRef"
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
    <!-- 选项管理：属性面板「管理选项」直接打开该字段的字典项抽屉 -->
    <!-- 不监听 item-changed：画布不读字典项（选项缓存已由抽屉自行清理），整页重拉会替换字段对象，
         触发属性面板按引用回填，冲掉用户尚未保存的编辑 -->
    <OptionManager ref="optionManagerRef" @placement-changed="handlePlacementChanged" />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted, onActivated } from 'vue'
  import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { ArrowLeft, Share, Plus } from '@element-plus/icons-vue'
  import {
    getPlacementCatalog,
    getFieldsByPlacement,
    getDictDefinitionList,
    type PlacementNode,
    type PlacementFieldItem,
    type DictDefinition
  } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { fieldCodesForPlacement } from '@/config/placementFieldSupport'
  import FieldSourcePanel from '../components/FieldSourcePanel.vue'
  import FieldPropertyPanel from '../components/FieldPropertyPanel.vue'
  import LinkageRuleDrawer from '../components/LinkageRuleDrawer.vue'
  import DynamicFormRenderer from '@/components/DynamicForm/DynamicFormRenderer.vue'
  import ListColumnDesigner from './ListColumnDesigner.vue'
  import OptionManager from './OptionManager.vue'
  import LocationPicker from './LocationPicker.vue'
  import { getOutOfPoolFields, getReferableFields } from './fieldSource'
  import { useCanvasActions, type ResolvedLocation } from './useCanvasActions'
  import { usePropertySave } from './usePropertySave'
  import { errorText } from '@/utils/errorText'
  import { useDictPerm } from '../composables/useDictPerm'
  import type { FieldControlContext } from '@/components/DynamicForm/DynamicFieldControl.vue'

  defineOptions({ name: 'DictFieldLayout' })

  const router = useRouter()
  const route = useRoute()
  // 按钮权限：本页路由名为 DictFieldLayout，取 system:dict-field-layout:* 前缀
  const { can } = useDictPerm()

  // 位置目录（菜单→子页面→子模块）
  const catalog = ref<PlacementNode[]>([])

  // 当前选中叶子 key（全路径 menu/subPage/subModule），未选为空串
  const locationKey = ref<string>('')

  // 当前选中位置路径 [menu, subPage, subModule]，由 locationKey 派生
  const path = ref<string[]>([])

  // 触发器显示的已选位置全名（菜单/子页面/子模块），未选为空
  const locationLabel = computed(() => {
    if (path.value.length !== 3) return ''
    const { menuName, subPageName, subModuleName } = resolveLocation()
    return `${menuName} / ${subPageName} / ${subModuleName}`
  })

  // 列表列编排器实例：切换 / 清空位置、离开页面前检查是否有未保存的列配置
  const columnDesignerRef = ref<InstanceType<typeof ListColumnDesigner>>()

  /** 列表列有未保存改动时先确认放弃；返回 true 表示可以继续 */
  async function confirmLeaveDraft() {
    const designer = columnDesignerRef.value
    if (!designer) return true
    return designer.confirmDiscard()
  }

  /** 位置选择器已确认切换 / 清空（清空时 key 为空串）：同步路径并重拉画布 */
  function handleLocationChange(key: string) {
    locationKey.value = key
    path.value = key ? key.split('/') : []
    handlePathChange()
  }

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
  function resolveLocation(): ResolvedLocation {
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

  // 进行中的目录请求：首次挂载与再次激活可能同时触发加载，共用同一请求
  let catalogTask: Promise<void> | null = null

  /** 加载位置目录：已加载则跳过；失败时目录保持为空，下次进入页面重试 */
  function loadCatalog(): Promise<void> {
    if (catalog.value.length) return Promise.resolve()
    if (!catalogTask) {
      catalogTask = (async () => {
        try {
          const { data } = await getPlacementCatalog()
          catalog.value = data || []
        } catch (error: unknown) {
          catalog.value = []
          ElMessage.error(errorText(error, '获取位置目录失败'))
        } finally {
          catalogTask = null
        }
      })()
    }
    return catalogTask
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
        // 字段编排设计态：要看到全部字段，不受当前人员字段权限过滤
        isListMode.value
          ? null
          : getFieldsByPlacement({ menu, subPage, subModule, scene: 'design' }),
        loadAllDefinitions()
      ])
      if (requestId !== dataRequest) return
      if (boundRes) canvasFields.value = boundRes.data?.list || []
      allDefinitions.value = all
      // 选中项若已不在画布则清空选中
      if (!canvasFields.value.some((f) => f.id === selectedId.value)) selectedId.value = null
    } catch (error: unknown) {
      if (requestId === dataRequest) ElMessage.error(errorText(error, '获取字段数据失败'))
    } finally {
      if (requestId === dataRequest) loading.value = false
    }
  }

  // 画布操作：拖入绑定字段、新增分组、移除绑定、拖拽排序
  const { handleAddField, handleAddGroup, handleRemove, handleSort } = useCanvasActions({
    canvasFields,
    selectedId,
    loading,
    fetchData,
    resolveLocation
  })

  // 字段属性面板实例：离开页面前把未失焦保存的文本草稿先上抛；保存失败时让其快照失效
  const propertyPanelRef = ref<InstanceType<typeof FieldPropertyPanel>>()

  // 属性面板保存：字段定义层、位置绑定层、容器层
  const { handleSaveField, handleSavePlacement, handleSaveContainer, waitPendingSaves } =
    usePropertySave({
      canvasFields,
      allDefinitions,
      // 保存失败时让面板快照失效：失败后不再失焦就离开，flush 仍会重试一次
      onSaveFailed: () => propertyPanelRef.value?.invalidateSynced()
    })

  /** 点选画布字段/容器 */
  function handleSelect(row: PlacementFieldItem) {
    selectedId.value = row.id
  }

  // 选项管理抽屉（含位置/映射弹窗），按位置项的 defId 定位字段定义
  const optionManagerRef = ref<InstanceType<typeof OptionManager> | null>(null)

  /** 打开选项管理：直接在编排页弹出该字段的字典项抽屉 */
  function handleManageOptions(f: PlacementFieldItem) {
    optionManagerRef.value?.open(f.defId)
  }

  /**
   * 选项管理里的位置弹窗改了绑定：画布即绑定，必须重拉，否则会对已删/已停用的绑定继续操作。
   * 重拉会替换字段对象、触发属性面板回填，先上抛未保存草稿并等保存结束
   */
  async function handlePlacementChanged() {
    propertyPanelRef.value?.flush()
    await waitPendingSaves()
    fetchData()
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

  // 离开页面（返回数据字典、切菜单、浏览器后退）前：先保存属性面板文本草稿，
  // 再次进入时会整页重拉画布，不先保存会被冲掉；列表列有未保存改动时再确认
  onBeforeRouteLeave(() => {
    propertyPanelRef.value?.flush()
    return confirmLeaveDraft()
  })

  onMounted(async () => {
    await loadCatalog()
    applyQueryLocation()
  })

  // 首次激活与 onMounted 同时发生，由 onMounted 负责首次加载
  let activatedOnce = false

  // 页面被缓存（keepAlive）后再次进入：onMounted 不会再跑，按 URL 参数重新预选位置
  onActivated(async () => {
    if (!activatedOnce) {
      activatedOnce = true
      return
    }
    // 离开时 flush 发出的保存可能还没返回，先等它们结束，避免重拉到保存前的旧数据
    await waitPendingSaves()
    // 上次目录加载失败时在此重试；已加载则直接跳过
    await loadCatalog()
    const before = locationKey.value
    await applyQueryLocation()
    // 位置未切换时重新拉取画布：带出离开期间在字段定义里改的是否必填等变化。
    // 整页重拉会替换字段对象、触发属性面板回填，未保存草稿已在离开路由时先行上抛
    if (locationKey.value === before) fetchData()
  })
</script>

<style scoped src="./field-layout.scss"></style>
