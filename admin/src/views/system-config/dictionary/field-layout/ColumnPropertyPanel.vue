<!-- 列属性面板：列表列编排器右栏。编辑选中列的表头/列宽/对齐/格式化，改动即同步到草稿，点「保存」后生效。 -->
<template>
  <section class="column-property-panel">
    <div class="panel-head">
      <span class="panel-title">列属性</span>
    </div>

    <div v-if="column" class="panel-body">
      <ElForm label-position="top" size="small" :disabled="disabled">
        <ElFormItem label="表头文案">
          <ElInput
            v-model="form.columnLabel"
            placeholder="留空则用字段名"
            maxlength="20"
            @input="emitSave()"
            @change="emitSave()"
          />
        </ElFormItem>
        <ElFormItem label="列宽（像素）">
          <ElInputNumber
            v-model="form.columnWidth"
            :min="WIDTH_MIN"
            :max="WIDTH_MAX"
            :step="10"
            controls-position="right"
            placeholder="留空自适应"
            style="width: 100%"
            @input="onWidthInput"
            @change="emitSave()"
            @blur="emitSave()"
          />
        </ElFormItem>
        <ElFormItem label="对齐方式">
          <ElSelect
            fit-input-width
            filterable
            v-model="form.columnAlign"
            style="width: 100%"
            @change="emitSave()"
          >
            <ElOption label="左对齐" value="left" />
            <ElOption label="居中" value="center" />
            <ElOption label="右对齐" value="right" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="格式化">
          <ElSelect
            fit-input-width
            filterable
            v-model="form.columnFormat"
            style="width: 100%"
            @change="emitSave()"
          >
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
  import { reactive, watch, onBeforeUnmount } from 'vue'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'ColumnPropertyPanel' })

  const props = defineProps<{
    /** 当前选中列，null 时展示引导态 */
    column: PlacementFieldItem | null
    /** 禁用编辑（保存进行中）：遮罩挡不住键盘，从源头禁止输入 */
    disabled?: boolean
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
    /** 是否有还在防抖中、没同步到草稿的列宽：父组件据此把它算作未保存 */
    (e: 'pending', value: boolean): void
  }>()

  // 本地编辑表单，随选中列回填
  const form = reactive({
    columnLabel: '',
    columnWidth: null as number | null,
    columnAlign: 'center',
    columnFormat: 'text'
  })

  // 列宽输入停顿多久后才同步草稿：打字过程中的中间值（如要输 700 先出现 70）不进预览
  const WIDTH_DEBOUNCE_MS = 300
  let widthTimer: ReturnType<typeof setTimeout> | undefined
  // 待同步的列宽，记下所属列 id：切换选中列时仍写回原来那一列。
  // 须声明在下方 immediate 侦听之前，否则首次回填时访问会报错
  let pendingWidth: { id: number; value: number | null } | null = null

  // 选中列变化时回填表单
  watch(
    () => props.column,
    (col) => {
      // 切到别的列：回填前把防抖中的列宽写回原列（此时表单里还是原列的值）。
      // 同一列换了对象（「取消」还原、保存后重载）：直接丢弃，否则会把还原前的值写回去
      clearPendingWidth(!!pendingWidth && pendingWidth.id !== col?.id)
      form.columnLabel = col?.columnLabel || ''
      form.columnWidth = col?.columnWidth ?? null
      form.columnAlign = col?.columnAlign || 'center'
      form.columnFormat = col?.columnFormat || 'text'
    },
    { immediate: true }
  )

  const WIDTH_MIN = 60
  const WIDTH_MAX = 600

  /** 上抛指定列的属性；id、columnWidth 单独传入，供列宽防抖写回原列时使用 */
  function emitProps(id: number, columnWidth: number | null) {
    emit('save', {
      id,
      columnLabel: form.columnLabel,
      columnWidth,
      columnAlign: form.columnAlign,
      columnFormat: form.columnFormat
    })
  }

  /** 取消列宽防抖；flush 为 true 时把还没同步的列宽立即写回所属列 */
  function clearPendingWidth(flush: boolean) {
    if (widthTimer) clearTimeout(widthTimer)
    widthTimer = undefined
    const pending = pendingWidth
    pendingWidth = null
    if (pending) emit('pending', false)
    if (flush && pending) emitProps(pending.id, pending.value)
  }

  /** 改动即同步到草稿：用表单当前值上抛（不接收参数，模板里写 emitSave 或 emitSave() 都安全） */
  function emitSave() {
    if (!props.column) return
    // 失焦 / 点 +- 时 @change 带的是校正后的最终值，以它为准，丢掉防抖中的中间值
    clearPendingWidth(false)
    emitProps(props.column.id, form.columnWidth)
  }

  /**
   * 列宽输入中同步草稿（防抖）。@input 先于 v-model 触发，且 v-model 收到的是按 min/max
   * 截断后的值（如输入 6 得 60），所以用回调参数；范围外的中间值跳过，失焦时 @change 会校正。
   * 清空视为自适应
   */
  function onWidthInput(value: number | null | undefined) {
    if (!props.column) return
    const width = value ?? null
    // 先取消上一次的防抖：越界时（如要输 700 时打出的 700 之前的 70）不让旧的中间值写进草稿
    clearPendingWidth(false)
    if (width !== null && (width < WIDTH_MIN || width > WIDTH_MAX)) return
    // 与草稿当前值相同（如点 +/- 后 change 已同步、随后又触发 input）：不建防抖
    if (width === (props.column.columnWidth ?? null)) return
    pendingWidth = { id: props.column.id, value: width }
    emit('pending', true)
    widthTimer = setTimeout(() => clearPendingWidth(true), WIDTH_DEBOUNCE_MS)
  }

  /** 立即把防抖中的列宽写进草稿（父组件保存 / 离开前调用） */
  function flush() {
    clearPendingWidth(true)
  }

  defineExpose({ flush })

  // 组件卸载前把还没同步的列宽写回草稿
  onBeforeUnmount(() => clearPendingWidth(true))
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
