<template>
  <section
    ref="panel"
    class="ocr-panel"
    :class="{ 'is-dragging': dragDepth > 0 }"
    aria-label="从图片填写客户资料"
    @dragenter.prevent="dragDepth++"
    @dragover.prevent
    @dragleave.prevent="dragDepth = Math.max(0, dragDepth - 1)"
    @drop.prevent="onDrop"
  >
    <input
      ref="picker"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      hidden
      @change="onPick"
    />
    <header class="ocr-bar">
      <span class="ocr-icon" aria-hidden="true">
        <ElIcon :size="22"><DocumentChecked /></ElIcon>
      </span>
      <div class="ocr-heading">
        <h3>{{ dragDepth ? '松开以识别图片' : '从图片填写' }}</h3>
        <p>拖入营业执照或企查查截图，也可直接粘贴截图。</p>
      </div>
      <ElButton
        ref="pickButton"
        type="primary"
        plain
        :icon="Upload"
        :loading="loading"
        @click="picker?.click()"
      >
        {{ file ? '更换图片' : '选择图片' }}
      </ElButton>
    </header>
    <p v-if="error" role="alert" class="ocr-feedback error">{{ error }}</p>
    <p v-if="applied" role="status" class="ocr-feedback success">
      <ElIcon><CircleCheckFilled /></ElIcon>{{ applied }}
    </p>

    <div v-if="result" class="ocr-review">
      <div class="ocr-file">
        <ElImage
          :src="preview"
          :preview-src-list="[preview]"
          fit="contain"
          preview-teleported
          class="ocr-thumbnail"
          alt="查看所选资料原图"
          ref="imageViewer"
          role="button"
          tabindex="0"
          aria-label="查看所选资料原图"
          @keydown.enter.prevent="imageViewer?.showPreview()"
          @keydown.space.prevent="imageViewer?.showPreview()"
        />
        <div class="ocr-file-info">
          <strong :title="file?.name">{{ file?.name }}</strong>
          <label>
            资料类型
            <select v-model="source" :disabled="loading" @change="switchSource">
              <option>营业执照</option>
              <option>企查查截图</option>
            </select>
          </label>
        </div>
      </div>
      <div class="ocr-results">
        <h4>核对预填内容 <small>模拟识别 · 示例数据</small></h4>
        <dl class="ocr-fields">
          <div v-for="row in rows" :key="row.key">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.fill ? row.value : row.existing }}</dd>
            <small v-if="!row.fill">保留已填内容</small>
            <small v-else-if="row.deferred">选择非国企类别后带入</small>
          </div>
        </dl>
        <details class="ocr-extra">
          <summary>其他识别信息</summary>
          <dl class="ocr-fields">
            <div v-for="key in referenceKeys" :key="key">
              <dt>{{ recognitionLabels[key] }}</dt
              ><dd>{{ result[key] }}</dd>
            </div>
          </dl>
        </details>
      </div>
      <footer class="ocr-actions">
        <span role="status">{{
          !rows.length
            ? '当前表单没有可预填字段'
            : toFill.length
              ? '仅填入空白字段'
              : '可预填字段均已有内容'
        }}</span>
        <ElButton @click="dismiss">取消</ElButton>
        <ElButton type="primary" :disabled="!toFill.length || loading" @click="apply">
          {{ toFill.length ? `填入 ${toFill.length} 项` : '无需填入' }}
        </ElButton>
      </footer>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
  import { DocumentChecked, Upload, CircleCheckFilled } from '@element-plus/icons-vue'
  import type { ButtonInstance, ImageInstance } from 'element-plus'
  import {
    getCustomerPrefillRows,
    recognizeCustomerImage,
    recognitionLabels,
    type CustomerRecognition,
    type CustomerImageSource,
    type DateAvailability,
    type PrefillKey
  } from '@/api/customerOcr'

  const props = defineProps<{
    current: Partial<Record<PrefillKey, unknown>>
    dateAvailability: DateAvailability
  }>()
  const emit = defineEmits<{ apply: [value: CustomerRecognition] }>()
  const panel = ref<HTMLElement>()
  const picker = ref<HTMLInputElement>()
  const pickButton = ref<ButtonInstance>()
  const imageViewer = ref<ImageInstance>()
  const file = shallowRef<File>()
  const preview = ref('')
  const source = ref<CustomerImageSource>('营业执照')
  const result = ref<CustomerRecognition>()
  const loading = ref(false)
  const error = ref('')
  const applied = ref('')
  const dragDepth = ref(0)
  const rows = computed(() =>
    result.value ? getCustomerPrefillRows(result.value, props.current, props.dateAvailability) : []
  )
  const toFill = computed(() => rows.value.filter((row) => row.fill))
  const referenceKeys = computed(() => {
    const shown = new Set<string>(rows.value.map((row) => row.key))
    return (Object.keys(recognitionLabels) as (keyof CustomerRecognition)[]).filter(
      (key) => !shown.has(key)
    )
  })
  let sequence = 0
  let pasteScope: Element | null = null

  function releasePreview() {
    if (preview.value) URL.revokeObjectURL(preview.value)
    preview.value = ''
  }

  function dismiss() {
    if (result.value && panel.value?.contains(document.activeElement))
      pickButton.value?.ref?.focus()
    sequence++
    releasePreview()
    file.value = undefined
    result.value = undefined
    error.value = ''
    loading.value = false
    source.value = '营业执照'
  }

  async function recognize(image: File, kind: CustomerImageSource) {
    const current = ++sequence
    loading.value = true
    error.value = ''
    applied.value = ''
    try {
      const data = await recognizeCustomerImage(image, kind)
      if (current !== sequence) return
      if (file.value !== image) {
        releasePreview()
        preview.value = URL.createObjectURL(image)
      }
      file.value = image
      source.value = kind
      result.value = data
    } catch (cause) {
      if (current === sequence) {
        dismiss()
        error.value = cause instanceof Error ? cause.message : '识别失败，请重新选择图片'
      }
    } finally {
      if (current === sequence) loading.value = false
    }
  }

  function switchSource() {
    if (file.value) void recognize(file.value, source.value)
  }

  function onPick(event: Event) {
    const input = event.target as HTMLInputElement
    const selected = input.files?.[0]
    input.value = ''
    if (selected) void recognize(selected, source.value)
  }

  function onDrop(event: DragEvent) {
    dragDepth.value = 0
    const files = event.dataTransfer?.files
    if (!files?.length) return
    if (files.length > 1) {
      error.value = '请每次拖入一张图片'
      return
    }
    void recognize(files[0], source.value)
  }

  function onPaste(event: Event) {
    const items = (event as ClipboardEvent).clipboardData?.items
    const image = Array.from(items ?? [])
      .find((item) => item.type.startsWith('image/'))
      ?.getAsFile()
    if (!image) return
    event.preventDefault()
    void recognize(image, source.value)
  }

  function apply() {
    if (!result.value || !toFill.value.length) return
    const filled = toFill.value.filter((row) => !row.deferred).map((row) => row.label)
    const deferred = toFill.value.some((row) => row.deferred)
    emit('apply', result.value)
    applied.value = [
      filled.length ? '已填入' + filled.join('、') : '',
      deferred ? '成立日期将在选择非国企类别后带入' : ''
    ]
      .filter(Boolean)
      .join('。')
    dismiss()
  }

  onMounted(() => {
    pasteScope = panel.value?.closest('[role="dialog"]') ?? panel.value ?? null
    pasteScope?.addEventListener('paste', onPaste)
  })
  onBeforeUnmount(() => {
    sequence++
    releasePreview()
    pasteScope?.removeEventListener('paste', onPaste)
  })
</script>

<style scoped>
  .ocr-panel {
    margin-bottom: 18px;
    padding: 14px 18px;
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-blank);
    border: 1px dashed var(--el-color-primary-light-6);
    border-radius: 8px;
  }
  .ocr-panel.is-dragging {
    background: var(--el-color-primary-light-9);
    outline: 2px solid var(--el-color-primary);
  }
  .ocr-bar,
  .ocr-file,
  .ocr-actions,
  .success {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .ocr-icon {
    display: grid;
    width: 40px;
    height: 40px;
    flex: none;
    place-items: center;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 9px;
  }
  .ocr-heading {
    flex: 1;
  }
  .ocr-heading h3,
  .ocr-results h4 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
  }
  .ocr-heading p,
  .ocr-feedback {
    margin: 4px 0 0;
    font-size: 13px;
  }
  .ocr-heading p,
  dt,
  small,
  .ocr-actions span,
  .ocr-file-info label {
    color: var(--el-text-color-secondary);
  }
  .ocr-review {
    display: grid;
    grid-template-columns: minmax(180px, 1fr) minmax(0, 3fr);
    gap: 16px 24px;
    margin-top: 14px;
    padding-top: 16px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
  .ocr-file {
    min-width: 0;
    align-self: start;
  }
  .ocr-thumbnail {
    width: 60px;
    height: 64px;
    flex: none;
    cursor: zoom-in;
    background: var(--el-fill-color-light);
    border-radius: 6px;
  }
  .ocr-file-info {
    min-width: 0;
    font-size: 13px;
  }
  .ocr-file-info strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ocr-file-info label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
  }
  .ocr-file-info select {
    padding: 3px 4px;
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-blank);
    border: 1px solid var(--el-border-color);
    border-radius: 4px;
  }
  .ocr-results h4 small {
    margin-left: 6px;
    font-size: 12px;
    font-weight: 400;
  }
  .ocr-fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr));
    gap: 12px;
    margin: 12px 0;
  }
  dt,
  .ocr-fields small,
  .ocr-actions span,
  .ocr-extra {
    font-size: 12px;
  }
  dd {
    margin: 3px 0 0;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .ocr-extra summary {
    width: fit-content;
    cursor: pointer;
    color: var(--el-text-color-regular);
  }
  .ocr-actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
  }
  .ocr-actions .el-button {
    margin: 0;
  }
  .ocr-feedback {
    margin-top: 10px;
  }
  .error {
    color: var(--el-color-danger);
  }
  .success {
    gap: 5px;
    color: var(--el-color-success-dark-2);
  }
  @media (max-width: 760px) {
    .ocr-panel {
      padding: 12px;
    }
    .ocr-review {
      grid-template-columns: minmax(0, 1fr);
    }
    .ocr-bar {
      flex-wrap: wrap;
    }
    .ocr-heading {
      min-width: 130px;
    }
  }
</style>
