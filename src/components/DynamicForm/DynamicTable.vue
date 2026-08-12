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
      style="width: 100%"
      @selection-change="onSelectionChange"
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
        :width="col.columnMinWidth ? undefined : col.columnWidth || undefined"
        :min-width="col.columnMinWidth || undefined"
        :align="col.columnAlign || 'center'"
        :fixed="col.columnFixed || undefined"
      />
      <ElTableColumn
        v-for="col in dataColumns"
        :key="col.id"
        :prop="col.dictCode"
        :label="col.columnLabel || col.dictName"
        :width="col.columnMinWidth ? undefined : col.columnWidth || undefined"
        :min-width="col.columnMinWidth || undefined"
        :align="col.columnAlign || 'left'"
        :fixed="col.columnFixed || undefined"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <!-- 逃生舱：页面提供列插槽则用之（操作/带色标签/子表等特殊渲染） -->
          <slot
            v-if="hasColSlot(col.dictCode)"
            :name="`col:${col.dictCode}`"
            :row="row"
            :value="row[col.dictCode]"
            :col="col"
          />
          <!-- 标签：按注入的 tagMaps 渲染带色 ElTag（沿用全站既有色彩规则） -->
          <ElTag
            v-else-if="col.columnFormat === 'tag'"
            :type="tagType(col.dictCode, row[col.dictCode])"
            size="small"
            disable-transitions
          >
            {{ tagLabel(col.dictCode, row[col.dictCode]) }}
          </ElTag>
          <!-- 其余：纯文本/金额千分位/日期 -->
          <span v-else>{{ formatCell(col, row[col.dictCode]) }}</span>
        </template>
      </ElTableColumn>
      <!-- 尾部操作列：页面提供 #actions 插槽时渲染，固定右侧（主列表增删改查按钮，不参与编排） -->
      <ElTableColumn
        v-if="hasActions"
        :label="actionLabel"
        :width="actionWidth"
        align="center"
        fixed="right"
        :resizable="false"
      >
        <template #default="{ row }">
          <slot name="actions" :row="row" />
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
  import { ElMessage } from 'element-plus'
  import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'DynamicTable' })

  /** 标签映射项：值 → 显示文案 + ElTag 类型（与页面既有 stageTagMap 结构一致） */
  interface TagMeta {
    label: string
    tagType?: '' | 'success' | 'warning' | 'info' | 'danger' | 'primary'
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
      /** 标签配色映射（按 dictCode → { 值: { label, tagType } }），供 tag 列渲染带色标签 */
      tagMaps?: Record<string, Record<string, TagMeta>>
      /** 尾部操作列标题（配合 #actions 插槽，主列表增删改查按钮，不参与编排） */
      actionLabel?: string
      /** 尾部操作列宽度 */
      actionWidth?: number | string
      /** 表格高度（主列表固定表头滚动用；关联子列表不传则自适应） */
      height?: number | string
      /** 运行时隐藏的列 dictCode（由页面「列设置」控制，叠加在配置列之上，不改编排配置） */
      hiddenCodes?: string[]
      /** 外部数据加载态（列表数据请求中），与内部列配置加载态合并显示 loading */
      dataLoading?: boolean
      /** 行主键字段（树形页与多选跨页保留必需），透传 ElTable row-key */
      rowKey?: string
      /** 树形配置，透传 ElTable tree-props（如 { children: 'children' }）；不传即扁平表 */
      treeProps?: { children?: string; hasChildren?: string }
      /** 树形默认全展开；配合 toggleTreeExpand 内建整表重渲染实现展开/折叠切换 */
      defaultExpandAll?: boolean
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
      selection: false,
      selectionWidth: 48,
      reserveSelection: false,
      selectable: undefined,
      size: undefined,
      stripe: true
    }
  )

  const emit = defineEmits<{
    /** 列配置加载完成：把配置列回传给页面，用于构建「列设置」清单 */
    (e: 'columns-loaded', columns: PlacementFieldItem[]): void
    /** 多选变化：转发 ElTable selection-change，回传当前选中行 */
    (e: 'selection-change', rows: Record<string, unknown>[]): void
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

  /** 该 dictCode 是否有页面提供的列插槽（逃生舱） */
  // 页面是否提供展开行插槽（提供才渲染展开列）
  const hasExpand = computed(() => !!slots.expand)

  function hasColSlot(dictCode: string): boolean {
    return !!slots[`col:${dictCode}`]
  }

  // 页面是否提供尾部操作列插槽（提供才渲染操作列）
  const hasActions = computed(() => !!slots.actions)

  // 运行时可见列：配置列剔除页面「列设置」隐藏项（配置决定有哪些列，列设置决定显隐）
  const visibleColumns = computed(() =>
    columns.value.filter((c) => !props.hiddenCodes.includes(c.dictCode))
  )
  // 行序号列（columnFormat=index）：走 ElTable 内建 type=index，渲染在数据列之前
  const indexColumns = computed(() =>
    visibleColumns.value.filter((c) => c.columnFormat === 'index')
  )
  // 数据列：除序号列外的普通列（含 text/tag/amount/date 及插槽逃生舱）
  const dataColumns = computed(() =>
    visibleColumns.value.filter((c) => c.columnFormat !== 'index')
  )

  /** ElTag 支持的类型（不含空串，'' 由下方兜底为 info） */
  type ElTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'
  /** 标签类型（从注入的 tagMaps 取，空串/缺省兜底 info） */
  function tagType(dictCode: string, value: unknown): ElTagType {
    return (props.tagMaps[dictCode]?.[String(value)]?.tagType || 'info') as ElTagType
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
      return Number.isFinite(num) ? num.toLocaleString() : String(value)
    }
    return String(value)
  }

  /** 拉取该位置的列配置：仅 column 节点、启用、显示，按 orderNum 升序 */
  async function load() {
    loading.value = true
    try {
      const { data } = await getFieldsByPlacement({
        menu: props.menu,
        subPage: props.subPage,
        subModule: props.subModule
      })
      columns.value = (data?.list || [])
        .filter((c) => c.nodeType === 'column' && c.status !== 0 && c.visible !== 0)
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      // 回传配置列，供页面构建「列设置」清单（列标签/顺序均来自编排配置）
      emit('columns-loaded', columns.value)
    } catch (error: any) {
      ElMessage.error(error.message || '加载列表配置失败')
      columns.value = []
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
</style>
