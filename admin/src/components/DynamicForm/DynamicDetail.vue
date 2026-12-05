<!-- 动态只读详情：真实业务页面只读态套用它即完成「配置驱动」的详情展示。
     职责：按位置拉取字段配置(nodeType=field) → 按 orderNum 渲染 ElDescriptions 只读项。
     与 DynamicTable(列表列) 对称，同读一份编排配置，保证编排预览与真实页一模一样。
     格式化靠页面注入：tagMaps(标签配色)/valueMaps(编码→文案)/#detail:${code} 插槽(不规则渲染)。 -->
<template>
  <div
    class="dynamic-detail detail-desc-uniform"
    :class="{ 'is-fixed-layout': presentation === 'table' && blocks.length === 1 && canFixLayout }"
    :style="{ '--dd-label-w': labelWidth, '--dd-cols': String(column) }"
  >
    <!-- groups 模式下编排里的分组标题节点把字段切成多块，每块前出标题（与表单分组同口径）；
         默认只有一块且无标题，渲染结构与原先一致 -->
    <template v-for="(block, bi) in blocks" :key="block.key">
      <h4 v-if="block.title" class="dynamic-detail__group">{{ block.title }}</h4>
      <DetailDescriptions
        :column="column"
        :size="size"
        :presentation="presentation"
        :class="{
          'dd-block-fixed': presentation === 'table' && blocks.length > 1 && canFixBlock(block.list)
        }"
      >
        <template #default="{ column: displayColumn }">
          <!-- 编排字段分两段：主段在前，tailCodes 指定的字段排到 #append 系统字段之后（仅末块） -->
          <template v-for="seg in segmentsOf(block.list, bi === blocks.length - 1)" :key="seg.key">
            <!-- 尾部固定系统字段(如 ID/创建时间/更新时间)，不参与编排 -->
            <slot v-if="seg.key === 'append'" name="append" />
            <template v-else>
              <ElDescriptionsItem
                v-for="f in seg.list"
                :key="f.id"
                :label="f.title || f.dictName || f.dictCode"
                :span="spanOf(f, displayColumn)"
              >
                <!-- 标签逃生舱：页面提供 #label:${code} 则替换标签文字（如附释义提示），否则用字段名 -->
                <template v-if="$slots[`label:${fieldKey(f)}`]" #label>
                  <slot :name="`label:${fieldKey(f)}`" :field="f" />
                </template>
                <!-- 优先级：#detail: 插槽 > tagMaps 标签 > 附件列表 > valueMaps 文案映射 > 纯文本；插槽名与映射键均按数据键 -->
                <slot
                  v-if="hasSlot(fieldKey(f))"
                  :name="`detail:${fieldKey(f)}`"
                  :entity="entity || {}"
                  :field="f"
                />
                <CustomerGradeTag
                  v-else-if="
                    ['clue', 'opportunity', 'bidding'].includes(menu) &&
                    fieldKey(f) === 'customerGrade'
                  "
                  :customer-id="entity?.customerId"
                  :grade="entity?.customerGrade"
                />
                <ElTag
                  v-else-if="tagMaps[fieldKey(f)]"
                  class="business-status-tag"
                  :type="tagType(fieldKey(f))"
                  :style="tagStyle(fieldKey(f))"
                  size="small"
                  disable-transitions
                >
                  {{ tagLabel(fieldKey(f)) }}
                </ElTag>
                <!-- 附件/图片类字段默认渲染为可预览、可下载的附件列表 -->
                <AttachmentListView
                  v-else-if="isFileField(f)"
                  :model-value="rawValue(fieldKey(f))"
                />
                <span v-else>{{ textValue(fieldKey(f)) }}</span>
              </ElDescriptionsItem>
            </template>
          </template>
        </template>
      </DetailDescriptions>
    </template>
    <ElEmpty
      v-if="!visibleFields.length"
      :image-size="80"
      :description="emptyText || '该位置暂未配置字段，请先在「页面字段编排」中配置'"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, useSlots, watch } from 'vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { ElMessage } from 'element-plus'
  import {
    getFieldsByPlacement,
    getFieldLinkageRules,
    type PlacementFieldItem,
    type FieldLinkageRule
  } from '@/api/dictionary'
  import { applyLinkage, isPlacementUsable } from './linkageEngine'
  import { fieldKey } from './fieldKey'
  import { supportsPlacementField } from '@/config/placementFieldSupport'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'

  defineOptions({ name: 'DynamicDetail' })

  /** ElTag 合法配色（收窄，排除空串） */
  type ElTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'
  /** 标签映射项：兼容站内两种历史结构(type / tagType) */
  interface TagMeta {
    label?: string
    type?: string
    tagType?: string
  }

  const props = withDefaults(
    defineProps<{
      /** 位置三级定位 */
      menu: string
      subPage: string
      subModule: string
      /** 实体数据对象，取值 entity[fieldKey]（按数据键） */
      entity?: Record<string, any> | null
      /** 每行列数，与真实页面对齐 */
      column?: number
      /** 详情文字尺寸；未设置时沿用 Element Plus 默认值 */
      size?: 'large' | 'default' | 'small'
      /** 详情页采用顶部标签和自适应列；编排预览保留表格展示 */
      presentation?: 'summary' | 'table'
      /** 标签字段配色映射：{ 数据键 fieldKey: { value: {label, type} } } */
      tagMaps?: Record<string, Record<string, TagMeta>>
      /** 编码→文案映射：{ 数据键 fieldKey: { value: '文案' } } */
      valueMaps?: Record<string, Record<string, string>>
      /** 标签列定宽，喂给全局 .detail-desc-uniform 的 --dd-label-w（默认容得下 9 字标签） */
      labelWidth?: string
      /** 空占位符 */
      placeholder?: string
      emptyText?: string
      /** 排到 #append 系统字段之后的编排字段（如附件须恒在最后），默认空即与原顺序一致 */
      tailCodes?: string[]
      /** 页面按业务条件隐藏的字段（与 DynamicFormRuntime 同名 prop 对称），默认空即零影响 */
      hiddenCodes?: string[]
      /** 按该位置的联动规则求显隐（与录入表单同口径），默认关即零影响 */
      linkage?: boolean
      /** 渲染编排里的分组标题节点（nodeType=group），与表单分组同口径，默认关即零影响 */
      groups?: boolean
    }>(),
    {
      entity: null,
      column: 2,
      presentation: 'table',
      tagMaps: () => ({}),
      valueMaps: () => ({}),
      tailCodes: () => [],
      hiddenCodes: () => [],
      linkage: false,
      groups: false,
      labelWidth: '150px',
      placeholder: '-'
    }
  )

  const slots = useSlots()
  const fields = ref<PlacementFieldItem[]>([])
  // 编排里的分组标题节点（仅 groups=true 时收集）
  const groupNodes = ref<PlacementFieldItem[]>([])
  // 该位置启用的联动规则（仅 linkage=true 时拉取）
  const linkageRules = ref<FieldLinkageRule[]>([])

  /** 该字段是否有自定义详情插槽(逃生舱) */
  function hasSlot(dictCode: string) {
    return !!slots[`detail:${dictCode}`]
  }

  /** 渲染分段：主段编排字段 → #append 系统字段 → tailCodes 尾段编排字段（各段内仍按 orderNum） */
  const visibleFields = computed(() => {
    // 联动规则按实体当前值求值（与 DynamicFormRuntime 同一引擎），未开启时 rules 为空即原字段
    const linked = applyLinkage(fields.value, linkageRules.value, props.entity || {})
    return props.hiddenCodes.length
      ? linked.filter((f) => !props.hiddenCodes.includes(fieldKey(f)))
      : linked
  })
  /** 某块的渲染分段；#append 与 tailCodes 尾段只挂在末块（tailCodes 与 hiddenCodes 同口径，按数据键） */
  function segmentsOf(list: PlacementFieldItem[], isLast: boolean) {
    const isTail = (f: PlacementFieldItem) => isLast && props.tailCodes.includes(fieldKey(f))
    const segs = [{ key: 'main', list: list.filter((f) => !isTail(f)) }]
    if (isLast) {
      segs.push({ key: 'append', list: [] }, { key: 'tail', list: list.filter(isTail) })
    }
    return segs
  }
  const segments = computed(() => segmentsOf(visibleFields.value, true))

  /**
   * 渲染块：无分组标题时只有一块（结构同原先）；groups 模式下按 orderNum 归入其前最近的分组标题，
   * 标题被 hiddenCodes 隐藏或组内字段全被隐藏时整块不出
   */
  const blocks = computed(() => {
    if (!visibleFields.value.length) return []
    const titles = groupNodes.value.filter((g) => !props.hiddenCodes.includes(fieldKey(g)))
    if (!titles.length) return [{ key: 'main', title: '', list: visibleFields.value }]
    const result: { key: string; title: string; list: PlacementFieldItem[] }[] = []
    for (const f of visibleFields.value) {
      const order = f.orderNum || 0
      // 当前字段归属的分组：orderNum 不大于字段的最后一个标题
      const g = [...titles].reverse().find((t) => (t.orderNum || 0) <= order)
      const key = g ? `g${g.id}` : 'main'
      let block = result[result.length - 1]
      if (!block || block.key !== key) {
        block = { key, title: g?.title || g?.dictName || '', list: [] }
        result.push(block)
      }
      block.list.push(f)
    }
    return result
  })

  /** 跨列字段(colSpan=24)在两列布局里占满整行 */
  function spanOf(f: PlacementFieldItem, column = props.column) {
    return Number(f.colSpan) === 24 ? column : 1
  }

  /** 能否锁死列宽（见 .detail-desc-uniform.is-fixed-layout）：
   *  table-layout:fixed 只按首行定列宽，首行若是整行跨列格，后续行的第二个标签列会被撑宽。
   *  Element getRows 的行为：仅当「首个字段自身就占满整行」时首行才不完整
   *  （首字段半宽、次字段整行时，次字段会被裁到剩余列数，首行仍是完整的标签+内容×column）。
   *  单列布局首行恒为「标签+内容」，天然安全。 */
  const canFixLayout = computed(() => {
    if (props.column === 1) return true
    // 取实际渲染的首个字段：tailCodes 里的字段被挪到尾段，不再是首行
    const first = segments.value[0].list[0] ?? visibleFields.value[0]
    if (!first) return false
    // 仅一个字段时 Element 会把它填满整行，首行同样不完整
    return visibleFields.value.length > 1 && spanOf(first) < props.column
  })
  /** 多块时逐块判定（口径同 canFixLayout，末块的 tailCodes 很少用，按块首字段判即可） */
  function canFixBlock(list: PlacementFieldItem[]) {
    if (props.column === 1) return true
    return list.length > 1 && spanOf(list[0]) < props.column
  }

  /** 附件/图片类字段（无插槽时走附件列表，支持预览与下载） */
  function isFileField(f: PlacementFieldItem) {
    return f.fieldType === 'file' || f.fieldType === 'image'
  }

  /** 取原始值 */
  function rawValue(dictCode: string) {
    return props.entity?.[dictCode]
  }

  /** 标签配色：'' 被 || 兜底为 info，收窄到 ElTagType */
  function tagStyle(dictCode: string) {
    const meta = props.tagMaps[dictCode]?.[String(rawValue(dictCode))]
    const label = meta?.label || String(rawValue(dictCode) ?? '')
    return getBusinessStatusTagStyle(businessStatusTagColor(label))
  }

  function tagType(dictCode: string): ElTagType {
    const meta = props.tagMaps[dictCode]?.[String(rawValue(dictCode))]
    return (meta?.type || meta?.tagType || 'info') as ElTagType
  }

  /** 标签文案：映射命中取 label，否则回退原值 */
  function tagLabel(dictCode: string) {
    const val = rawValue(dictCode)
    return props.tagMaps[dictCode]?.[String(val)]?.label || val || props.placeholder
  }

  /** 纯文本值：先查 valueMaps 文案映射，未命中用原值，空值用占位符 */
  function textValue(dictCode: string) {
    const val = rawValue(dictCode)
    const mapped = props.valueMaps[dictCode]?.[String(val)]
    if (mapped != null) return mapped
    return val == null || val === '' ? props.placeholder : val
  }

  /** 按位置拉取字段配置(仅 nodeType=field、启用、可见)，按 orderNum 排序 */
  async function load() {
    const { menu, subPage, subModule } = props
    if (!menu || !subPage || !subModule) {
      fields.value = []
      linkageRules.value = []
      return
    }
    const loc = { menu, subPage, subModule }
    try {
      // 规则拉取失败不阻断字段渲染（与 DynamicFormRuntime 同口径）
      const [{ data }, linkageRes] = await Promise.all([
        getFieldsByPlacement(loc),
        props.linkage
          ? getFieldLinkageRules(loc).catch(() => ({ data: { list: [] } }))
          : Promise.resolve({ data: { list: [] as FieldLinkageRule[] } })
      ])
      linkageRules.value = linkageRes.data?.list || []
      // 与 DynamicFormRuntime 同一生效判据，保证同位置表单与详情字段集合一致
      // 位置支持规则也与 Runtime 一致（不在本位置支持清单的编码不展示）
      const usable = (data?.list || [])
        .filter(
          (p) => isPlacementUsable(p) && (!p.dictCode || supportsPlacementField(loc, p.dictCode))
        )
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      fields.value = usable.filter((p) => p.nodeType === 'field')
      groupNodes.value = props.groups ? usable.filter((p) => p.nodeType === 'group') : []
    } catch (error: any) {
      fields.value = []
      groupNodes.value = []
      linkageRules.value = []
      ElMessage.error(error.message || '获取详情字段配置失败')
    }
  }

  // 位置变化重新拉取
  watch(() => [props.menu, props.subPage, props.subModule], load, { immediate: true })

  // 供页面在数据就绪后主动刷新
  defineExpose({ reload: load })
</script>

<style scoped>
  /* 与 DynamicTable 运行时组件对称：根容器撑满宿主宽度，不加外壳（嵌入业务页卡片内）。
     列宽统一规则见全局 .detail-desc-uniform（app.scss），与原生 ElDescriptions 详情块共用一份。 */
  .dynamic-detail {
    width: 100%;
  }

  /* 多块时逐块锁列宽（单块仍走根上的 .is-fixed-layout），口径见 app.scss .detail-desc-uniform */
  :deep(.dd-block-fixed .el-descriptions__table) {
    table-layout: fixed;
  }

  .dynamic-detail__group {
    margin: 16px 0 8px;
    font-size: var(--el-font-size-base);
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
