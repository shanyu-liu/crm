<!-- 表单设计器·左侧已有字段库：陈列数据字典中的已有字段，搜索过滤，拖入右侧画布即绑定到当前位置；已绑定当前位置的字段置灰标注「已添加」且不可再拖 -->
<template>
  <section class="field-source-panel">
    <div class="lib-head">
      <span class="lib-title">已有字段</span>
      <span class="lib-sub">拖入右侧画布即绑定到当前位置</span>
    </div>

    <!-- 字段搜索 -->
    <div class="lib-search">
      <ElInput
        v-model="keyword"
        placeholder="搜索字段名称"
        clearable
        :prefix-icon="Search"
      />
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
          <span class="field-name" :title="f.dictName">{{ f.dictName }}</span>
          <ElTag size="small" type="info" disable-transitions class="field-type">
            {{ typeLabel(f.fieldType) }}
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
  import {
    FIELD_WIDGET_METAS,
    type DictDefinition,
    type DictFieldType
  } from '@/api/dictionary'

  const props = defineProps<{
    /** 可供绑定的已有字段（启用状态的字典分类） */
    fields: DictDefinition[]
    /** 已绑定到当前位置的字段编码集合，用于置灰标注「已添加」 */
    boundCodes: string[]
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

  // 按关键词过滤字段（已绑定的仍展示，仅置灰不可拖）
  const filteredFields = computed(() => {
    const kw = keyword.value.trim()
    return kw ? props.fields.filter((f) => f.dictName.includes(kw)) : props.fields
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
  function cloneField(f: DictDefinition) {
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

      .field-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .field-type {
        flex-shrink: 0;
      }

      .bound-tag {
        flex-shrink: 0;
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
