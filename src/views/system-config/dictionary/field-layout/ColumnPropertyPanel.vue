<!-- 列属性面板：列表列编排器右栏。编辑选中列的表头/列宽/对齐/格式化，改动即保存。 -->
<template>
  <section class="column-property-panel">
    <div class="panel-head">
      <span class="panel-title">列属性</span>
    </div>

    <div v-if="column" class="panel-body">
      <ElForm label-position="top" size="small">
        <ElFormItem label="表头文案">
          <ElInput
            v-model="form.columnLabel"
            placeholder="留空则用字段名"
            maxlength="20"
            @change="emitSave"
          />
        </ElFormItem>
        <ElFormItem label="列宽（像素）">
          <ElInputNumber
            v-model="form.columnWidth"
            :min="60"
            :max="600"
            :step="10"
            controls-position="right"
            placeholder="留空自适应"
            style="width: 100%"
            @change="emitSave"
          />
        </ElFormItem>
        <ElFormItem label="对齐方式">
          <ElSelect fit-input-width filterable v-model="form.columnAlign" style="width: 100%" @change="emitSave">
            <ElOption label="左对齐" value="left" />
            <ElOption label="居中" value="center" />
            <ElOption label="右对齐" value="right" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="格式化">
          <ElSelect fit-input-width filterable v-model="form.columnFormat" style="width: 100%" @change="emitSave">
            <ElOption label="纯文本" value="text" />
            <ElOption label="标签" value="tag" />
            <ElOption label="金额（千分位）" value="amount" />
            <ElOption label="日期" value="date" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
    </div>

    <ElEmpty v-else :image-size="80" description="点选一列以配置属性" />
  </section>
</template>

<script setup lang="ts">
  import { reactive, watch } from 'vue'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'ColumnPropertyPanel' })

  const props = defineProps<{
    /** 当前选中列，null 时展示引导态 */
    column: PlacementFieldItem | null
  }>()

  const emit = defineEmits<{
    (
      e: 'save',
      payload: {
        id: number
        columnLabel: string
        columnWidth: number | null
        columnAlign: string
        columnFormat: string
      }
    ): void
  }>()

  // 本地编辑表单，随选中列回填
  const form = reactive({
    columnLabel: '',
    columnWidth: null as number | null,
    columnAlign: 'center',
    columnFormat: 'text'
  })

  // 选中列变化时回填表单
  watch(
    () => props.column,
    (col) => {
      form.columnLabel = col?.columnLabel || ''
      form.columnWidth = col?.columnWidth ?? null
      form.columnAlign = col?.columnAlign || 'center'
      form.columnFormat = col?.columnFormat || 'text'
    },
    { immediate: true }
  )

  /** 改动即保存：携带当前列 id + 表单值上抛父级 */
  function emitSave() {
    if (!props.column) return
    emit('save', {
      id: props.column.id,
      columnLabel: form.columnLabel,
      columnWidth: form.columnWidth,
      columnAlign: form.columnAlign,
      columnFormat: form.columnFormat
    })
  }
</script>

<style lang="scss" scoped>
  .column-property-panel {
    @include designer-panel;
    width: 300px;
    flex-shrink: 0;

    .panel-head {
      @include designer-panel-head;
    }

    .panel-body {
      @include designer-panel-body;
    }
  }
</style>
