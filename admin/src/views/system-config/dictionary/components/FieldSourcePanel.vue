<!-- 表单设计器·左侧已有字段库：陈列数据字典中的已有字段，搜索过滤，拖入右侧画布即绑定到当前位置；已绑定当前位置的字段置灰标注「已添加」且不可再拖 -->
<template>
  <section class="field-source-panel">
    <div class="lib-head">
      <span class="lib-title">已有字段</span>
      <span class="lib-sub">拖入右侧画布即绑定到当前位置</span>
    </div>

    <!-- 字段搜索 -->
    <div class="lib-search">
      <ElInput v-model="keyword" placeholder="搜索字段名称或编码" clearable :prefix-icon="Search" />
    </div>

    <div class="lib-body">
      <VueDraggable
        :model-value="filteredFields"
        :group="{ name: 'form-widget', pull: 'clone', put: false }"
        :sort="false"
        :clone="cloneField"
        filter=".is-bound"
        item-key="dictCode"
        class="field-list"
      >
        <div
          v-for="f in filteredFields"
          :key="f.dictCode"
          class="field-item"
          :class="{ 'is-bound': isBound(f.dictCode) }"
        >
          <ElIcon class="field-icon"><component :is="iconMap[iconOf(f.fieldType)]" /></ElIcon>
          <!-- 名称与编码分两行：单行时两个标签会把名称挤成「客…」，编码也无处显示 -->
          <div class="field-text" :title="`${f.dictName}（${f.dictCode}）`">
            <span class="field-name">{{ f.dictName }}</span>
            <span class="field-code">{{ f.dictCode }}</span>
          </div>
          <!-- 类型与「已添加」上下叠放，不再横向抢占名称宽度 -->
          <div class="field-tags">
            <ElTag size="small" type="info" disable-transitions class="field-type">
              {{ typeLabel(f.fieldType) }}
            </ElTag>
            <!-- 池外字段：仅搜索时出现，提示拖入后该列可能没有数据 -->
            <ElTag
              v-if="f.outOfPool && !isBound(f.dictCode)"
              size="small"
              type="warning"
              disable-transitions
              class="out-pool-tag"
              title="不在当前位置的字段池内，拖入后该列可能没有数据"
            >
              池外
            </ElTag>
            <ElTag
              v-if="isBound(f.dictCode)"
              size="small"
              type="success"
              disable-transitions
              class="bound-tag"
            >
              已添加
            </ElTag>
          </div>
        </div>
      </VueDraggable>

      <ElEmpty
        v-if="!filteredFields.length"
        :image-size="80"
        :description="keyword ? '没有匹配的字段' : '暂无可用字段，请先在数据字典中新建'"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { VueDraggable } from 'vue-draggable-plus'
  import * as ElIcons from '@element-plus/icons-vue'
  import { Search } from '@element-plus/icons-vue'
  import { FIELD_WIDGET_METAS, type DictFieldType } from '@/api/dictionary'
  import type { SourceField } from '../field-layout/fieldSource'

  const props = defineProps<{
    /** 可供绑定的已有字段（启用状态的字典分类） */
    fields: SourceField[]
    /** 已绑定到当前位置的字段编码集合，用于置灰标注「已添加」 */
    boundCodes: string[]
    /** 池外字段：平时不陈列，只在输入关键词时并入搜索范围（排在池内结果之后） */
    extraFields?: SourceField[]
  }>()

  // 图标名 → 图标组件映射，字段元数据只存字符串名，此处按需取组件
  const iconMap = ElIcons as Record<string, unknown>

  // 字段名搜索关键词
  const keyword = ref('')

  // 已绑定编码集合，判断字段是否已添加
  const boundSet = computed(() => new Set(props.boundCodes))

  /** 该字段是否已绑定到当前位置 */
  function isBound(dictCode: string) {
    return boundSet.value.has(dictCode)
  }

  /** 字段可被搜索的文本：编码、名称，以及池外字段同码其它定义的名称 */
  function searchTexts(f: SourceField) {
    return [f.dictCode, f.dictName, ...(f.aliases ?? [])].map((t) => t.toLowerCase())
  }

  /**
   * 在一组字段里按关键词匹配，精确命中（名称/别名/编码完全相同）排前、包含项随后。
   * 不做截断：精确命中时仍保留包含项，避免输到最后一个字符结果突然只剩一项
   */
  function matchFields(list: readonly SourceField[], kw: string) {
    const exact: SourceField[] = []
    const partial: SourceField[] = []
    for (const f of list) {
      const texts = searchTexts(f)
      if (texts.some((t) => t === kw)) exact.push(f)
      else if (texts.some((t) => t.includes(kw))) partial.push(f)
    }
    return [...exact, ...partial]
  }

  // 按关键词过滤字段（已绑定的仍展示，仅置灰不可拖）
  // 无关键词只陈列池内字段；有关键词时池内匹配项在前，池外匹配项接在后面
  const filteredFields = computed(() => {
    const kw = keyword.value.trim().toLowerCase()
    if (!kw) return props.fields
    return [...matchFields(props.fields, kw), ...matchFields(props.extraFields ?? [], kw)]
  })

  /** 字段类型 → 图标名（缺省用文本图标） */
  function iconOf(t: DictFieldType) {
    return FIELD_WIDGET_METAS.find((w) => w.value === t)?.icon || 'EditPen'
  }

  /** 字段类型编码 → 显示名 */
  function typeLabel(t: DictFieldType) {
    return FIELD_WIDGET_METAS.find((w) => w.value === t)?.label || t
  }

  /**
   * 克隆拖拽项：拖入画布时传递携带 dictCode 的引用标记，
   * 画布据此把已有字段绑定到当前位置（不新建字典分类）
   */
  function cloneField(f: SourceField) {
    return { dictCode: f.dictCode, dictName: f.dictName, fieldType: f.fieldType, __ref: true }
  }
</script>

<style lang="scss" scoped>
  .field-source-panel {
    @include designer-panel;
    width: 240px;
    flex-shrink: 0;

    .lib-head {
      @include designer-panel-head;
      // 标题与副标题基线对齐
      align-items: baseline;
      gap: 8px;

      .lib-title {
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
      }

      .lib-sub {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .lib-search {
      flex-shrink: 0;
      padding: 12px 12px 0;
    }

    .lib-body {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
    }

    // 字段列表：单列纵向排列
    .field-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    // 单个字段：图标 + 名称 + 类型，可拖拽
    .field-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 8px;
      background-color: var(--el-fill-color-light);
      cursor: grab;
      font-size: 13px;
      transition: border-color 0.2s;

      &:hover {
        border-color: var(--el-color-primary);
      }

      &:active {
        cursor: grabbing;
      }

      .field-icon {
        flex-shrink: 0;
        font-size: 15px;
        color: var(--el-color-primary);
      }

      // 名称 + 编码两行：min-width: 0 让 flex 子项可收缩，省略号才生效
      .field-text {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
        line-height: 1.3;
      }

      .field-name,
      .field-code {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .field-code {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      // 类型 / 已添加 纵向叠放，右对齐，不参与收缩
      .field-tags {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
      }

      // 已绑定：置灰、禁止拖拽
      &.is-bound {
        cursor: not-allowed;
        opacity: 0.55;

        &:hover {
          border-color: var(--el-border-color-lighter);
        }

        .field-icon {
          color: var(--el-text-color-secondary);
        }
      }
    }
  }
</style>
