<!-- 字段位置配置弹窗：业务字段在全系统的位置绑定统一入口，含未编排的字段定义；必填跟随各位置 -->
<template>
  <ElDrawer :model-value="open" size="1600px" @update:model-value="handleClose" @open="init">
    <template #header>
      <span>字段位置配置</span>
      <span v-if="dictName" class="dialog-sub">（{{ dictName }}）</span>
    </template>

    <div class="placement-toolbar">
      <span class="tip"
        >该字段在全系统的位置绑定，按位置设置是否必填；停用与删除仅作用于所选位置，字段定义本身的启停在「编辑定义」中修改</span
      >
      <!-- 该字段的定义已全部删除时没有可归属的定义，新增的绑定无处显示，故禁用 -->
      <ElButton
        v-if="can('placement')"
        type="primary"
        size="small"
        :icon="Plus"
        :disabled="!queryId"
        @click="handleAdd"
        >新增位置</ElButton
      >
    </div>

    <ElTable
      v-loading="loading"
      :data="list"
      border
      stripe
      max-height="440"
      empty-text="该字段暂未配置位置绑定"
    >
      <ElTableColumn prop="menuName" label="菜单" min-width="120" align="center" />
      <ElTableColumn prop="subPageName" label="子页面" min-width="120" align="center" />
      <ElTableColumn label="子模块" min-width="150" align="center">
        <template #default="{ row }">
          <span>{{ row.subModuleName || '-' }}</span>
          <ElTooltip v-if="!inCatalog(row)" :content="INVALID_TIP" placement="top">
            <ElTag size="small" type="danger" disable-transitions class="pos-warn">位置失效</ElTag>
          </ElTooltip>
        </template>
      </ElTableColumn>
      <ElTableColumn label="生效方式" width="110" align="center">
        <template #default="{ row }">
          <ElTooltip :content="kindTip(row.nodeKind)" placement="top">
            <ElTag
              :type="row.nodeKind === 'form' ? 'primary' : 'info'"
              size="small"
              disable-transitions
            >
              {{ row.nodeKind === 'form' ? '表单录入' : '列表列' }}
            </ElTag>
          </ElTooltip>
        </template>
      </ElTableColumn>
      <ElTableColumn label="是否必填" width="100" align="center">
        <template #default="{ row }">
          <ElTag
            v-if="row.nodeKind === 'form'"
            :type="row.required === 1 ? 'danger' : 'info'"
            size="small"
            disable-transitions
          >
            {{ row.required === 1 ? '必填' : '非必填' }}
          </ElTag>
          <span v-else>-</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="顺序" width="70" align="center">
        <template #default="{ row }">{{ row.orderNum ?? '-' }}</template>
      </ElTableColumn>
      <ElTableColumn label="宽度" width="90" align="center">
        <template #default="{ row }">{{ widthLabel(row as DictGroupPlacement) }}</template>
      </ElTableColumn>
      <ElTableColumn label="状态" width="130" align="center">
        <template #default="{ row }">
          <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ row.status === 1 ? '启用' : '停用' }}
          </ElTag>
          <!-- 绑定启用但所属定义已停用：页面上同样不显示，单独标出免得误判 -->
          <ElTag
            v-if="row.definitionStatus !== 1"
            type="warning"
            size="small"
            disable-transitions
            class="pos-warn"
            >定义已停用</ElTag
          >
        </template>
      </ElTableColumn>
      <ElTableColumn prop="updateTime" label="更新时间" width="160" align="center">
        <template #default="{ row }">{{ row.updateTime || '-' }}</template>
      </ElTableColumn>
      <!-- 位置绑定增改启停删归 placement，编辑定义归 edit；无任何行内按钮时整列隐藏 -->
      <ElTableColumn v-if="hasAnyRowAction" label="操作" width="330" align="left" fixed="right">
        <template #default="{ row }">
          <div class="op-actions">
            <ElButton
              v-if="can('placement')"
              link
              type="primary"
              @click="handleEdit(row as DictGroupPlacement)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('placement')"
              link
              type="primary"
              @click="handleToggleStatus(row as DictGroupPlacement)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <!-- 位置失效时编排页无法定位，禁用避免跳过去是空位置 -->
            <ElButton
              v-if="canGoLayout"
              link
              type="primary"
              :disabled="!inCatalog(row)"
              @click="handleGoLayout(row as DictGroupPlacement)"
              >去编排</ElButton
            >
            <ElButton
              v-if="canEditDefinition"
              link
              type="primary"
              @click="handleEditDefinition(row.definitionId)"
              >编辑定义</ElButton
            >
            <ElButton
              v-if="can('placement')"
              link
              type="danger"
              @click="handleDelete(row as DictGroupPlacement)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="dictFieldPlacement"
              :entity-id="(row as DictGroupPlacement).id"
            />
          </div>
        </template>
      </ElTableColumn>
    </ElTable>
    <!-- 未编排的字段定义：定义存在但没有任何位置绑定，业务页面不显示，也不计入使用范围 -->
    <section v-if="unplaced.length" class="unplaced-block">
      <div class="block-head">
        <span class="block-title">未编排的字段定义</span>
        <span class="block-hint">{{ unplacedHint }}</span>
      </div>
      <ElTable :data="unplaced" size="small" border>
        <ElTableColumn prop="dictCode" label="字段编码" min-width="140" show-overflow-tooltip />
        <ElTableColumn prop="menuName" label="菜单" min-width="120" align="center" />
        <ElTableColumn prop="subPageName" label="子页面" min-width="120" align="center" />
        <ElTableColumn label="子模块" min-width="150" align="center">
          <template #default="{ row }">
            <span>{{ row.subModuleName || '-' }}</span>
            <ElTooltip v-if="!inCatalog(row)" :content="INVALID_TIP" placement="top">
              <ElTag size="small" type="danger" disable-transitions class="pos-warn"
                >位置失效</ElTag
              >
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="生效方式" width="110" align="center">
          <template #default="{ row }">
            <ElTooltip :content="kindTip(row.nodeKind)" placement="top">
              <ElTag
                :type="row.nodeKind === 'form' ? 'primary' : 'info'"
                size="small"
                disable-transitions
              >
                {{ row.nodeKind === 'form' ? '表单录入' : '列表列' }}
              </ElTag>
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="定义状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
              {{ row.status === 1 ? '启用' : '停用' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <!-- 删除定义归 delete；无任何行内按钮时整列隐藏 -->
        <ElTableColumn v-if="hasAnyUnplacedAction" label="操作" width="200" align="left">
          <template #default="{ row }">
            <div class="op-actions">
              <ElButton
                v-if="canGoLayout"
                link
                type="primary"
                :disabled="!inCatalog(row)"
                @click="handleGoLayout(row as DictFieldPosition)"
                >去编排</ElButton
              >
              <ElButton
                v-if="canEditDefinition"
                link
                type="primary"
                @click="handleEditDefinition(row.definitionId)"
                >编辑定义</ElButton
              >
              <ElButton
                v-if="can('delete')"
                link
                type="danger"
                @click="handleDeleteDefinition(row as DictFieldPosition)"
                >删除</ElButton
              >
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </section>

    <template #footer>
      <ElButton @click="handleClose(false)">关闭</ElButton>
    </template>

    <!-- 新增/编辑位置绑定 -->
    <FieldPlacementFormDialog
      v-model:open="formVisible"
      :dict-code="formDictCode"
      :dict-name="dictName"
      :catalog="catalog"
      :edit-data="editingPlacement"
      @success="reload"
    />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getPlacementCatalog,
    getFieldGroupPlacementList,
    updateFieldPlacementStatus,
    deleteFieldPlacement,
    deleteDictDefinition,
    type DictFieldPosition,
    type DictGroupPlacement,
    type PlacementNode
  } from '@/api/dictionary'
  import { errorText } from '@/utils/errorText'
  import FieldPlacementFormDialog from './FieldPlacementFormDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useDictPerm, FIELD_LAYOUT_ROUTE } from '../composables/useDictPerm'

  const props = withDefaults(
    defineProps<{
      open: boolean
      /** 当前字段任一条定义 id：按其所属业务字段汇总全部位置绑定与未编排定义 */
      definitionId: number | null
      /** 当前字段编码（新增位置时使用） */
      dictCode: string
      /** 当前字段名称（展示用） */
      dictName: string
      /** 是否提供「编辑定义」：仅数据字典主页能承接定义编辑表单 */
      allowEditDefinition?: boolean
    }>(),
    { allowEditDefinition: false }
  )

  const emit = defineEmits<{
    'update:open': [value: boolean]
    /** 位置绑定或字段定义有增删改，父级据此刷新使用范围与导航计数 */
    changed: []
    /** 打开某条字段定义的编辑表单 */
    'edit-definition': [definitionId: number]
  }>()

  /** 位置三级编码，绑定行与未编排定义行共用 */
  type PlacementKey = { menu?: string | null; subPage?: string | null; subModule?: string | null }

  const INVALID_TIP = '该位置编码不在位置目录中，无法编排，请核对字段的所属位置配置'

  // 编排页内打开时不提供「去编排」：同一路由只换参数不会重新预选位置。
  // 与权限前缀一样在创建时按所属页定下，停用页残留的弹窗不随当前路由变化
  const canGoLayout = useRoute().name !== FIELD_LAYOUT_ROUTE

  // 按钮权限（按所在页取前缀）：位置绑定归 placement，编辑定义归 edit，删除定义归 delete
  const { can } = useDictPerm()
  const canEditDefinition = computed(() => props.allowEditDefinition && can('edit'))
  const hasAnyRowAction = computed(
    () => canGoLayout || canEditDefinition.value || ['placement', 'audit-log'].some((a) => can(a))
  )
  const hasAnyUnplacedAction = computed(
    () => canGoLayout || canEditDefinition.value || can('delete')
  )

  const loading = ref(false)
  const list = ref<DictGroupPlacement[]>([])
  const unplaced = ref<DictFieldPosition[]>([])
  const unplacedHint = computed(
    () =>
      `共 ${unplaced.value.length} 条，尚未编排进页面，业务页面暂不显示；可去编排拖入画布，或删除该定义`
  )
  const catalog = ref<PlacementNode[]>([])
  // 实际查询用的定义 id：删掉的若正是它，换成同字段剩余的定义，保证还能查到其余位置
  const queryId = ref<number | null>(null)

  // 表单弹窗状态
  const formVisible = ref(false)
  const editingPlacement = ref<DictGroupPlacement | null>(null)
  // 编辑沿用该绑定自身的编码（同一业务字段下各位置编码可能不同），新增用当前字段编码
  const formDictCode = computed(() => editingPlacement.value?.dictCode || props.dictCode)
  const router = useRouter()

  /** 位置编码三级都能在目录树里找到才可编排；目录未加载时不误报失效 */
  function inCatalog(row: PlacementKey) {
    if (!catalog.value.length) return true
    const menuNode = catalog.value.find((n) => n.value === row.menu)
    const pageNode = menuNode?.children?.find((n) => n.value === row.subPage)
    return !!pageNode?.children?.some((n) => n.value === row.subModule)
  }

  /** 生效方式说明：表单位置按此处配置决定必填，列表位置只作列展示 */
  function kindTip(kind?: string | null) {
    return kind === 'list'
      ? '列表位置：字段在该处作为列表列显示，不涉及必填'
      : '表单位置：字段在该处作为录入项显示，是否必填按此处配置'
  }

  /** 表单占列转文案：24 栅格制 */
  function colSpanLabel(span?: number | null) {
    if (span === null || span === undefined) return '-'
    if (span >= 24) return '整行'
    if (span >= 12) return '二列'
    if (span >= 8) return '三列'
    return `${span}/24`
  }

  /** 宽度列：列表位置显示列宽，表单位置显示占列 */
  function widthLabel(row: DictGroupPlacement) {
    if (row.nodeKind === 'list') return row.columnWidth ? `${row.columnWidth}px` : '自适应'
    return colSpanLabel(row.colSpan)
  }

  /** 加载位置目录（仅首次） */
  async function loadCatalog() {
    if (catalog.value.length) return
    try {
      const { data } = await getPlacementCatalog()
      catalog.value = data || []
    } catch (error: unknown) {
      catalog.value = []
      ElMessage.error(errorText(error, '获取位置目录失败'))
    }
  }

  // 请求序号：切换字段或连续操作会并发取数，只接受最新一次结果，避免旧响应盖掉新数据
  let fetchSeq = 0

  /** 加载该业务字段的全部位置绑定与未编排定义 */
  async function fetchList() {
    const seq = ++fetchSeq
    if (!queryId.value) {
      list.value = []
      unplaced.value = []
      loading.value = false
      return
    }
    loading.value = true
    try {
      const { data } = await getFieldGroupPlacementList(queryId.value)
      if (seq !== fetchSeq) return
      list.value = data?.list || []
      unplaced.value = data?.unplaced || []
    } catch (error: unknown) {
      if (seq === fetchSeq) ElMessage.error(errorText(error, '获取位置绑定失败'))
    } finally {
      // 仅最新请求负责收起加载态
      if (seq === fetchSeq) loading.value = false
    }
  }

  /** 弹窗打开时初始化 */
  function init() {
    queryId.value = props.definitionId
    loadCatalog()
    fetchList()
  }

  /** 有增删改后重取并通知父级刷新计数 */
  async function reload() {
    await fetchList()
    emit('changed')
  }

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  function handleAdd() {
    editingPlacement.value = null
    formVisible.value = true
  }

  function handleEdit(row: DictGroupPlacement) {
    editingPlacement.value = row
    formVisible.value = true
  }

  async function handleToggleStatus(row: DictGroupPlacement) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateFieldPlacementStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      reload()
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '操作失败'))
    }
  }

  async function handleDelete(row: DictGroupPlacement) {
    // 与删除定义同一拼法：缺级不显示 null/undefined
    const label = [row.menuName, row.subPageName, row.subModuleName].filter(Boolean).join('/')
    try {
      await ElMessageBox.confirm(`确定删除位置绑定「${label}」吗？`, '提示', { type: 'warning' })
      await deleteFieldPlacement(row.id)
      ElMessage.success('删除成功')
      reload()
    } catch (error: unknown) {
      // 取消不算失败：ElMessageBox 的 reject 值是 'cancel' / 'close'
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '删除失败'))
    }
  }

  /** 删掉的若是查询所用定义，换成同字段剩余的任一定义 */
  function nextQueryId(removed: number): number | null {
    const ids = [...list.value, ...unplaced.value].map((p) => p.definitionId)
    return ids.find((id) => id !== removed) ?? null
  }

  /** 删除未编排的字段定义：字段在其他位置仍保留 */
  async function handleDeleteDefinition(row: DictFieldPosition) {
    const label = [row.menuName, row.subPageName, row.subModuleName].filter(Boolean).join(' / ')
    try {
      await ElMessageBox.confirm(
        `确定删除「${label}」处的该字段吗？将同时清理该位置的编排记录；被其他编排、联动规则引用或已有业务数据的字段不可删除，只能停用`,
        '提示',
        { type: 'warning' }
      )
      await deleteDictDefinition(row.definitionId)
      ElMessage.success('删除成功')
      if (queryId.value === row.definitionId) queryId.value = nextQueryId(row.definitionId)
      reload()
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '删除失败'))
    }
  }

  /** 跳字段编排页并预选该位置，同时关闭弹窗 */
  function handleGoLayout(row: DictGroupPlacement | DictFieldPosition) {
    emit('update:open', false)
    router.push({
      name: FIELD_LAYOUT_ROUTE,
      query: { menu: row.menu, subPage: row.subPage, subModule: row.subModule }
    })
  }

  function handleEditDefinition(definitionId: number) {
    emit('edit-definition', definitionId)
  }
</script>

<style lang="scss" scoped src="./FieldPlacementDialog.scss"></style>
