<!-- 动态只读详情：真实业务页面只读态套用它即完成「配置驱动」的详情展示。
     职责：按位置拉取字段配置(nodeType=field) → 按 orderNum 渲染 ElDescriptions 只读项。
     与 DynamicTable(列表列) 对称，同读一份编排配置，保证编排预览与真实页一模一样。
     格式化靠页面注入：tagMaps(标签配色)/valueMaps(编码→文案)/#detail:${code} 插槽(不规则渲染)。 -->
<template>
  <div class="dynamic-detail">
    <ElDescriptions v-if="fields.length" :column="column" border>
      <ElDescriptionsItem
        v-for="f in fields"
        :key="f.id"
        :label="f.title || f.dictName || f.dictCode"
        :span="spanOf(f)"
      >
        <!-- 优先级：#detail: 插槽 > tagMaps 标签 > valueMaps 文案映射 > 纯文本 -->
        <slot
          v-if="hasSlot(f.dictCode)"
          :name="`detail:${f.dictCode}`"
          :entity="entity || {}"
          :field="f"
        />
        <ElTag
          v-else-if="tagMaps[f.dictCode]"
          :type="tagType(f.dictCode)"
          size="small"
          disable-transitions
        >
          {{ tagLabel(f.dictCode) }}
        </ElTag>
        <span v-else>{{ textValue(f.dictCode) }}</span>
      </ElDescriptionsItem>
      <!-- 尾部固定系统字段(如 ID/创建时间/更新时间)，不参与编排 -->
      <slot name="append" />
    </ElDescriptions>
    <ElEmpty
      v-else
      :image-size="80"
      :description="emptyText || '该位置暂未配置字段，请先在「页面字段编排」中配置'"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, useSlots, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'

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
      /** 实体数据对象，取值 entity[dictCode] */
      entity?: Record<string, any> | null
      /** 每行列数，与真实页面对齐 */
      column?: number
      /** 标签字段配色映射：{ dictCode: { value: {label, type} } } */
      tagMaps?: Record<string, Record<string, TagMeta>>
      /** 编码→文案映射：{ dictCode: { value: '文案' } } */
      valueMaps?: Record<string, Record<string, string>>
      /** 空占位符 */
      placeholder?: string
      emptyText?: string
    }>(),
    {
      entity: null,
      column: 2,
      tagMaps: () => ({}),
      valueMaps: () => ({}),
      placeholder: '-'
    }
  )

  const slots = useSlots()
  const fields = ref<PlacementFieldItem[]>([])

  /** 该字段是否有自定义详情插槽(逃生舱) */
  function hasSlot(dictCode: string) {
    return !!slots[`detail:${dictCode}`]
  }

  /** 跨列字段(colSpan=24)在两列布局里占满整行 */
  function spanOf(f: PlacementFieldItem) {
    return Number(f.colSpan) === 24 ? props.column : 1
  }

  /** 取原始值 */
  function rawValue(dictCode: string) {
    return props.entity?.[dictCode]
  }

  /** 标签配色：'' 被 || 兜底为 info，收窄到 ElTagType */
  function tagType(dictCode: string): ElTagType {
    const meta = props.tagMaps[dictCode]?.[String(rawValue(dictCode))]
    return ((meta?.type || meta?.tagType) || 'info') as ElTagType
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
      return
    }
    try {
      const { data } = await getFieldsByPlacement({ menu, subPage, subModule })
      fields.value = (data?.list || [])
        .filter((p) => p.nodeType === 'field' && p.status !== 0 && p.visible !== 0)
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    } catch (error: any) {
      fields.value = []
      ElMessage.error(error.message || '获取详情字段配置失败')
    }
  }

  // 位置变化重新拉取
  watch(() => [props.menu, props.subPage, props.subModule], load, { immediate: true })

  // 供页面在数据就绪后主动刷新
  defineExpose({ reload: load })
</script>

<style scoped>
  /* 与 DynamicTable 运行时组件对称：根容器撑满宿主宽度，不加外壳（嵌入业务页卡片内） */
  .dynamic-detail {
    width: 100%;

    /* 标签列不折行：border 模式下长内容会挤压标签列导致中文逐字换行，
       nowrap 让标签列自动撑到最长标签宽度，整齐不断行 */
    :deep(.el-descriptions__label.is-bordered-label) {
      white-space: nowrap;
      /* 内容多行时标签顶部对齐，避免居中造成的视觉错位 */
      vertical-align: top;
    }
  }
</style>

