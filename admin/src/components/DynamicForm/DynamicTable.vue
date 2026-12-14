<!-- 动态表格运行时：真实详情页 Tab 列表套用它即完成「列配置驱动」。
     职责：按位置拉取列配置(nodeType=column) → 生成 ElTableColumn → 按 columnFormat 渲染单元格。
     特殊列(操作/带色标签/嵌套子表)走 #col:${dictCode} 插槽逃生舱，与表单引擎 #field: 对称。 -->
<template>
  <div v-loading="loading || dataLoading" class="dynamic-table-runtime">
    <ElTable
      v-if="columns.length"
      ref="elTableRef"
      :key="renderKey"
      :data="data"
      border
      :stripe="stripe"
      :size="size"
      :empty-text="emptyText"
      :height="height"
      :row-key="rowKey"
      :tree-props="treeProps"
      :default-expand-all="defaultExpandAll"
      :row-class-name="rowClassName"
      style="width: 100%"
      @selection-change="onSelectionChange"
      @row-click="onRowClick"
    >
      <!-- 可选多选列：页面传 selection 时渲染，固定最前（须配合 row-key 才能跨页保留选择） -->
      <ElTableColumn
        v-if="selection"
        type="selection"
        :width="selectionWidth"
        :reserve-selection="reserveSelection"
        :selectable="selectable"
        fixed="left"
      />
      <!-- 可选展开行：页面提供 #expand 插槽时渲染（如拜访记录的待办子表） -->
      <ElTableColumn v-if="hasExpand" type="expand">
        <template #default="{ row }">
          <slot name="expand" :row="row" />
        </template>
      </ElTableColumn>
      <!-- 行序号列：columnFormat=index 时走 ElTable 内建 type=index，不绑 prop/不渲染单元格插槽 -->
      <ElTableColumn
        v-for="col in indexColumns"
        :key="col.id"
        type="index"
        :label="col.columnLabel || col.dictName"
        :width="colWidth(col)"
        :min-width="colMinWidth(col)"
        :align="col.columnAlign || 'center'"
        :fixed="col.columnFixed || undefined"
      />
      <ElTableColumn
        v-for="col in dataColumns"
        :key="col.id"
        :prop="fieldKey(col)"
        :label="col.columnLabel || col.dictName"
        :width="colWidth(col)"
        :min-width="colMinWidth(col)"
        :align="col.columnAlign || 'center'"
        :fixed="col.columnFixed || undefined"
        :show-overflow-tooltip="!props.wrapCodes.includes(fieldKey(col))"
      >
        <!-- 表头说明：页面经 headerTips 登记的列在标题前加问号提示，未登记列只显示标题 -->
        <template v-if="props.headerTips[fieldKey(col)]" #header>
          <span class="dt-header-tip">
            <!-- 限宽：提示文案常为长句，不限宽会被拉成横跨屏幕的单行 -->
            <ElTooltip
              :content="props.headerTips[fieldKey(col)]"
              placement="top"
              :popper-style="{ maxWidth: '320px' }"
            >
              <ElIcon class="dt-header-tip__icon"><QuestionFilled /></ElIcon>
            </ElTooltip>
            {{ col.columnLabel || col.dictName }}
          </span>
        </template>
        <template #default="{ row }">
          <!-- 逃生舱：页面提供列插槽则用之（操作/带色标签/子表等特殊渲染） -->
          <slot
            v-if="hasColSlot(fieldKey(col))"
            :name="`col:${fieldKey(col)}`"
            :row="row"
            :value="row[fieldKey(col)]"
            :col="col"
          />
          <!-- 标签：按注入的 tagMaps 渲染带色 ElTag（沿用全站既有色彩规则） -->
          <CustomerGradeTag
            v-else-if="
              ['clue', 'opportunity', 'bidding'].includes(menu) && fieldKey(col) === 'customerGrade'
            "
            :customer-id="row.customerId"
            :grade="row.customerGrade"
          />
          <ElTag
            v-else-if="col.columnFormat === 'tag'"
            class="business-status-tag"
            :type="tagType(fieldKey(col), row[fieldKey(col)])"
            :style="tagStyle(fieldKey(col), row[fieldKey(col)])"
            size="small"
            disable-transitions
          >
            {{ tagLabel(fieldKey(col), row[fieldKey(col)]) }}
          </ElTag>
          <!-- 其余：纯文本/金额千分位/日期 -->
          <span v-else>{{ formatCell(col, row[fieldKey(col)]) }}</span>
        </template>
      </ElTableColumn>
      <!-- 尾部操作列：页面提供 #actions 插槽时渲染，固定右侧（主列表增删改查按钮，不参与编排） -->
      <ElTableColumn
        v-if="hasActions()"
        :label="actionLabel"
        :width="actionWidth"
        :align="actionsAlign ? 'left' : 'center'"
        fixed="right"
        :resizable="false"
      >
        <template #default="{ row }">
          <!-- 操作按钮统一出口：actionsAlign 开启时套流式左对齐补位容器，
               条件按钮(如调整状态/转招投标)缺失时后续按钮向前补位，每行统一左起点、无空白 -->
          <div v-if="actionsAlign" class="dt-actions">
            <slot name="actions" :row="row" />
          </div>
          <slot v-else name="actions" :row="row" />
        </template>
      </ElTableColumn>
    </ElTable>
    <ElEmpty
      v-else-if="!loading"
      :image-size="80"
      description="该列表暂未配置列，请先在「页面字段编排」中配置"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, useSlots, watch } from 'vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { ElMessage } from 'element-plus'
  import { QuestionFilled } from '@element-plus/icons-vue'
  import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'
  import { toPlacementKey, poolSourcesFor, excludedCodesFor } from '@/config/fieldPool'
  import { fieldKey } from './fieldKey'
  import { isPlacementUsable } from './linkageEngine'
  import { formatDisplayValue } from '@/utils/displayValue'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'

  defineOptions({ name: 'DynamicTable' })

  /** 标签映射项：值 → 显示文案 + ElTag 类型（与页面既有 stageTagMap 结构一致） */
  interface TagMeta {
    label: string
    tagType?: '' | 'success' | 'warning' | 'info' | 'danger' | 'primary'
    color?: string
  }

  const props = withDefaults(
    defineProps<{
      /** 位置三级定位 */
      menu: string
      subPage: string
      subModule: string
      /** 列表数据 */
      data: Record<string, unknown>[]
      /** 空数据文案 */
      emptyText?: string
      /** 标签配色映射（按数据键 fieldKey → { 值: { label, tagType } }），供 tag 列渲染带色标签 */
      tagMaps?: Record<string, Record<string, TagMeta>>
      /** 尾部操作列标题（配合 #actions 插槽，主列表增删改查按钮，不参与编排） */
      actionLabel?: string
      /** 尾部操作列宽度 */
      actionWidth?: number | string
      /** 表格高度（主列表固定表头滚动用；关联子列表不传则自适应） */
      height?: number | string
      /** 运行时隐藏的列数据键 fieldKey（由页面「列设置」控制，叠加在配置列之上，不改编排配置） */
      hiddenCodes?: string[]
      /** 外部数据加载态（列表数据请求中），与内部列配置加载态合并显示 loading */
      dataLoading?: boolean
      /** 行主键字段（树形页与多选跨页保留必需），透传 ElTable row-key */
      rowKey?: string
      /** 树形配置，透传 ElTable tree-props（如 { children: 'children' }）；不传即扁平表 */
      treeProps?: { children?: string; hasChildren?: string }
      /** 树形默认全展开；配合 toggleTreeExpand 内建整表重渲染实现展开/折叠切换 */
      defaultExpandAll?: boolean
      rowClassName?: (arg: { row: Record<string, unknown>; rowIndex: number }) => string
      /** 是否渲染前置多选列（type=selection，固定最前） */
      selection?: boolean
      /** 多选列宽度，默认 48（个别页面原表用 50 等自定义值时透传以零偏差） */
      selectionWidth?: number | string
      /** 多选跨页保留选择（须配合 rowKey 才生效，否则静默失效） */
      reserveSelection?: boolean
      /** 行级可选性判断，透传 selection 列 selectable（如禁用已下架行） */
      selectable?: (row: Record<string, unknown>, index: number) => boolean
      /** 表格尺寸，透传 ElTable size；不传即 Element 默认（嵌入式分析型子表用 small 保持紧凑以零偏差） */
      size?: '' | 'small' | 'default' | 'large'
      /** 斑马纹，透传 ElTable stripe，默认 true；个别原表无斑马纹时传 false 以零偏差 */
      stripe?: boolean
      /** 操作列按钮左对齐补位（默认 true）：条件按钮缺失时后续按钮向前补位、每行统一左起点；
       *  个别确需居中的页面传 false 回退居中 */
      actionsAlign?: boolean
      /** 需关闭溢出省略的列数据键 fieldKey：默认全列 show-overflow-tooltip（单行省略+悬浮提示），
       *  列插槽渲染多行内容（如逐条铺开的关联列表）时会被压成一行，需在此登记以放开换行 */
      wrapCodes?: string[]
      /** 表头问号提示（数据键 fieldKey → 提示文案），未登记的列表头不变 */
      headerTips?: Record<string, string>
    }>(),
    {
      data: () => [],
      emptyText: '暂无数据',
      tagMaps: () => ({}),
      actionLabel: '操作',
      actionWidth: 180,
      height: undefined,
      hiddenCodes: () => [],
      dataLoading: false,
      rowKey: undefined,
      treeProps: undefined,
      defaultExpandAll: undefined,
      rowClassName: undefined,
      selection: false,
      selectionWidth: 48,
      reserveSelection: false,
      selectable: undefined,
      size: undefined,
      stripe: true,
      actionsAlign: true,
      wrapCodes: () => [],
      headerTips: () => ({})
    }
  )

  const emit = defineEmits<{
    /**
     * 列配置加载完成：把配置列回传给页面，用于构建「列设置」清单。
     * candidateCodes 为「候选列」的数据键 fieldKey——来自同实体其它编排位置、本列表未配置的字段，
     * 供页面把它们在「字段配置」里默认置为不勾选（页面初始列不变，用户可自行勾出）。
     */
    (e: 'columns-loaded', columns: PlacementFieldItem[], candidateCodes: string[]): void
    /** 多选变化：转发 ElTable selection-change，回传当前选中行 */
    (e: 'selection-change', rows: Record<string, unknown>[]): void
    /** 点击行时转发 ElTable row-click，供需要行内预览的列表选择当前记录 */
    (e: 'row-click', row: Record<string, unknown>, column: unknown, event: MouseEvent): void
  }>()

  const slots = useSlots()
  const loading = ref(false)
  const columns = ref<PlacementFieldItem[]>([])
  // ElTable 实例引用：供页面通过 clearSelection 清空多选（分配/批量操作后重置勾选态）
  const elTableRef = ref<{ clearSelection: () => void } | null>(null)
  // 整表重渲染键：toggleTreeExpand 递增以强制 ElTable 重建，实现树形全展开/全折叠切换
  const renderKey = ref(0)

  // 转发多选变化事件给页面
  function onSelectionChange(rows: Record<string, unknown>[]): void {
    emit('selection-change', rows)
  }

  function onRowClick(row: Record<string, unknown>, column: unknown, event: MouseEvent): void {
    emit('row-click', row, column, event)
  }

  /** 该数据键 fieldKey 是否有页面提供的列插槽（逃生舱） */
  // 页面是否提供展开行插槽（提供才渲染展开列）
  const hasExpand = computed(() => !!slots.expand)

  function hasColSlot(dictCode: string): boolean {
    return !!slots[`col:${dictCode}`]
  }

  // 页面是否提供尾部操作列插槽（提供才渲染操作列）。slots 非响应式，computed 会缓存首次结果，
  // 页面按权限/Tab 条件化 #actions 时列不随之显隐，故改为每次渲染求值
  function hasActions(): boolean {
    return !!slots.actions
  }

  // 运行时可见列：配置列剔除页面「列设置」隐藏项（配置决定有哪些列，列设置决定显隐）
  const visibleColumns = computed(() =>
    columns.value.filter((c) => !props.hiddenCodes.includes(fieldKey(c)))
  )
  // 行序号列（columnFormat=index）：走 ElTable 内建 type=index，渲染在数据列之前
  const indexColumns = computed(() =>
    visibleColumns.value.filter((c) => c.columnFormat === 'index')
  )
  // 数据列：除序号列外的普通列（含 text/tag/amount/date 及插槽逃生舱）
  const dataColumns = computed(() => visibleColumns.value.filter((c) => c.columnFormat !== 'index'))

  /**
   * 自适应填充列 id：ElTable 中只有设了 min-width 的列参与瓜分剩余空间，
   * 固定 width 列不拉伸。当整表所有可见列都是固定 width（无任一 min-width 列）、
   * 列宽总和小于容器时，右侧会留白。此处兜底挑一列转 min-width 撑满：
   *   - 若已有任一列配了 columnMinWidth，尊重编排配置，不干预（返回 null）
   *   - 否则优先选最后一个文本列（长文本列拉伸最自然），无则退选最后一个数据列
   * 空间不足时该列保持原宽、整表横向滚动，两种场景均正确。
   */
  const fillColumnId = computed<number | null>(() => {
    const cols = [...indexColumns.value, ...dataColumns.value]
    // 已有自适应列（含 min-width 的序号/数据列）则不干预
    if (cols.some((c) => c.columnMinWidth)) return null
    // 候选池排除固定列（columnFixed）：冻结列依赖确定宽度与主表体对齐，
    // 改成可伸缩 min-width 会导致 Element Plus 固定列叠加层与主体错位
    const candidates = dataColumns.value.filter((c) => !c.columnFixed)
    if (!candidates.length) return null
    // 优先最后一个文本列（长文本拉伸最自然），否则末列候选；
    // 只按格式挑，不看对齐——对齐是显示、拉伸是宽度，两者正交
    const textCols = candidates.filter((c) => c.columnFormat === 'text')
    const target = textCols.length
      ? textCols[textCols.length - 1]
      : candidates[candidates.length - 1]
    return target.id
  })

  /** 该列渲染用的固定宽度：填充列与 min-width 列不占固定宽（返回 undefined 由 min-width 接管） */
  function colWidth(col: PlacementFieldItem): number | string | undefined {
    if (col.id === fillColumnId.value || col.columnMinWidth) return undefined
    return col.columnWidth || undefined
  }

  /** 该列渲染用的最小宽度：填充列取原固定宽为下限（保底不被压缩），否则用编排 min-width */
  function colMinWidth(col: PlacementFieldItem): number | string | undefined {
    if (col.id === fillColumnId.value) return col.columnWidth || 120
    return col.columnMinWidth || undefined
  }

  /** ElTag 支持的类型（不含空串，'' 由下方兜底为 info） */
  type ElTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'
  /** 标签类型（从注入的 tagMaps 取，空串/缺省兜底 info） */
  function tagType(dictCode: string, value: unknown): ElTagType {
    return (props.tagMaps[dictCode]?.[String(value)]?.tagType || 'info') as ElTagType
  }

  function tagStyle(dictCode: string, value: unknown) {
    const meta = props.tagMaps[dictCode]?.[String(value)]
    const label = meta?.label || (value != null ? String(value) : '')
    return getBusinessStatusTagStyle(meta?.color || businessStatusTagColor(label))
  }

  /** 标签文案（从注入的 tagMaps 取，缺省原值/-） */
  function tagLabel(dictCode: string, value: unknown): string {
    return props.tagMaps[dictCode]?.[String(value)]?.label || (value != null ? String(value) : '-')
  }

  /** 单元格格式化：amount 千分位 / date 原样 / text 纯文本，容错回退纯文本 */
  function formatCell(col: PlacementFieldItem, value: unknown): string {
    if (value == null || value === '') return '-'
    if (col.columnFormat === 'amount') {
      const num = Number(value)
      return Number.isFinite(num) ? num.toLocaleString() : formatDisplayValue(value)
    }
    return formatDisplayValue(value)
  }

  /** 本位置的候选列数据键 fieldKey（来自同实体其它位置，默认不勾选） */
  const candidateCodes = ref<string[]>([])

  /**
   * 合成候选列：把同实体其它编排位置（兄弟列表 + 详情）有、本列表没有的字段补成列。
   * 兄弟列表的 column 节点直接复用（自带列宽/对齐/格式），详情的 field 节点合成纯文本列。
   * 全部追加在配置列之后，由页面置为默认不勾选——打开页面看到的列不变，用户可自行勾出。
   */
  async function buildCandidates(configured: PlacementFieldItem[]): Promise<PlacementFieldItem[]> {
    const selfKey = toPlacementKey(props.menu, props.subPage, props.subModule)
    const sources = poolSourcesFor(selfKey)
    if (!sources.length) return []

    const excluded = excludedCodesFor(selfKey)
    // 去重按数据键（同一记录属性只出一列）；排除名单来自字段池配置，按编码与数据键两种口径比对（见下方 isExcluded）
    const seen = new Set(configured.map((c) => fieldKey(c)))
    // 池内位置并发拉取；单个位置失败只损失它贡献的候选列，不影响主列表渲染
    const results = await Promise.all(
      sources.map((key) => {
        const [menu, subPage, subModule] = key.split('/')
        return getFieldsByPlacement({ menu, subPage, subModule })
          .then((r) => r.data?.list || [])
          .catch(() => [] as PlacementFieldItem[])
      })
    )

    const candidates: PlacementFieldItem[] = []
    let order = Math.max(0, ...configured.map((c) => c.orderNum || 0))
    for (const list of results) {
      for (const item of list) {
        // 只收字段/列节点（跳过 group/columns/tabs 布局容器）、启用态、非行序号列
        const isField = item.nodeType === 'field' || item.nodeType === 'column'
        // 字段定义停用（dictStatus=0）的候选列同样不补，与表单/详情口径一致（3.5.8.8-16）
        if (!isField || item.status === 0 || item.dictStatus === 0 || item.columnFormat === 'index')
          continue
        // 排除名单混有编码与记录属性名（fieldPool 的 aliases 键是属性名），两种口径都认
        const isExcluded = excluded.has(item.dictCode) || excluded.has(fieldKey(item))
        if (!item.dictCode || seen.has(fieldKey(item)) || isExcluded) continue
        seen.add(fieldKey(item))
        order += 1
        const label = item.columnLabel || item.title || item.dictName
        candidates.push(
          item.nodeType === 'column'
            ? // 复用兄弟列表的列定义：仅覆盖顺序与显隐（兄弟表里隐藏的列在本表仍可勾出）
              { ...item, orderNum: order, visible: 1 }
            : {
                ...item,
                nodeType: 'column',
                orderNum: order,
                visible: 1,
                columnLabel: label,
                // 详情的 field 节点无列属性：一律合成纯文本列，按表头字数估宽（14px/字 + 内边距），
                // 不按 fieldType 推 tag——tag 文案依赖页面注入的 tagMaps，缺失时会显示码值
                columnFormat: 'text',
                columnAlign: 'center',
                columnWidth: null,
                columnMinWidth: Math.max(110, label.length * 14 + 32),
                columnFixed: undefined
              }
        )
      }
    }
    return candidates
  }

  /**
   * 拉取该位置的列配置：仅 column 节点、字段定义启用、位置绑定启用、显示，按 orderNum 升序；
   * 再补同实体候选列。启用判据复用 isPlacementUsable，与表单/详情/导入一致（3.5.8.8-16），
   * 列表导出由列表已加载列派生，随之一致
   */
  async function load() {
    loading.value = true
    try {
      const { data } = await getFieldsByPlacement({
        menu: props.menu,
        subPage: props.subPage,
        subModule: props.subModule
      })
      const configured = (data?.list || [])
        .filter((c) => c.nodeType === 'column' && isPlacementUsable(c))
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      const candidates = await buildCandidates(configured)
      // 候选标记与隐藏列同口径，按数据键回传（页面列设置据此构建 hiddenCodes）
      candidateCodes.value = candidates.map((c) => fieldKey(c))
      columns.value = [...configured, ...candidates]
      // 回传全部列 + 候选标记，供页面构建「列设置」清单（列标签/顺序均来自编排配置）
      emit('columns-loaded', columns.value, candidateCodes.value)
    } catch (error: any) {
      ElMessage.error(error.message || '加载列表配置失败')
      columns.value = []
      candidateCodes.value = []
    } finally {
      loading.value = false
    }
  }

  watch(() => [props.menu, props.subPage, props.subModule], load, { immediate: true })

  // 树形展开/折叠切换：递增 renderKey 强制整表重建，配合 defaultExpandAll 生效
  // 注意：会重置表格内部瞬时态（排序/高亮），树形页目前无此依赖
  function toggleTreeExpand(): void {
    renderKey.value++
  }

  // 清空多选：转发 ElTable clearSelection（分配/批量操作成功后重置勾选态）
  function clearSelection(): void {
    elTableRef.value?.clearSelection()
  }

  defineExpose({ reload: load, toggleTreeExpand, clearSelection })
</script>

<style scoped>
  .dynamic-table-runtime {
    width: 100%;
    /* 撑满父容器，使内部 ElTable 的 height="100%"（主列表固定表头滚动）能正确解析 */
    height: 100%;
  }

  /* 操作列按钮统一容器：撑满单元格 + 流式左对齐，条件按钮缺失时后续按钮向前补位、每行统一左起点 */
  .dt-actions {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 12px;
    width: 100%;
  }

  /* 按钮去掉默认左边距，改由 gap 统一控制间距。
     注意：表格内 link 按钮的 8px margin 由 el-ui.scss 全局规则以 !important 施加，
     scoped 选择器特异性压不过它，实际归零依赖 el-ui.scss 里针对 .dt-actions 的例外规则。 */
  .dt-actions :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  /* 表头问号提示：图标与标题同行，色取主题主色以示可悬停 */
  .dt-header-tip {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .dt-header-tip__icon {
    color: var(--el-color-primary);
    cursor: help;
  }
</style>
