<!-- 规则说明：平时一行只读展示，点编辑后原地切换为输入框，保存成功才退出编辑。 -->
<template>
  <div class="rule-remark">
    <span class="remark-label">{{ label }}：</span>
    <template v-if="!editing">
      <span class="remark-text" :class="{ 'is-empty': !value }" :title="value">
        {{ value || '未填写' }}
      </span>
      <ElButton
        link
        type="primary"
        :icon="EditPen"
        :disabled="disabled"
        :aria-label="`编辑${label}`"
        @click="startEdit"
      />
    </template>
    <div v-else class="remark-editor">
      <ElInput
        ref="inputRef"
        v-model="draft"
        :maxlength="maxLength"
        :show-word-limit="Boolean(maxLength)"
        :placeholder="placeholder"
        :aria-label="label"
        :disabled="saving"
        @keydown.enter="onEnter"
        @keydown.esc="cancel"
      />
      <ElButton type="primary" :loading="saving" @click="submit">保存</ElButton>
      <ElButton :disabled="saving" @click="cancel">取消</ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { nextTick, ref } from 'vue'
  import type { InputInstance } from 'element-plus'
  import { EditPen } from '@element-plus/icons-vue'

  const props = defineProps<{
    /** 已保存的规则说明 */
    value: string
    /** 字段名称（取字段编排配置） */
    label: string
    placeholder: string
    maxLength?: number
    disabled: boolean
    /** 提交说明，返回是否保存成功；失败时保持编辑状态 */
    save: (text: string) => Promise<boolean>
  }>()
  const emit = defineEmits<{ cancel: [] }>()

  const editing = ref(false)
  const saving = ref(false)
  const draft = ref('')
  const inputRef = ref<InputInstance>()

  // 进入编辑：以已保存的说明为草稿，并聚焦输入框
  async function startEdit() {
    draft.value = props.value
    editing.value = true
    await nextTick()
    inputRef.value?.focus()
  }

  // 输入法组合态下的回车只用于确认候选词，不提交；ElInput 的 keydown 类型为 Event | KeyboardEvent
  // Safari 先触发 compositionend 再触发 keydown，此时 isComposing 为 false，需再判断 keyCode 229
  function onEnter(e: Event | KeyboardEvent) {
    const key = e as KeyboardEvent
    if (key.isComposing || key.keyCode === 229) return
    e.preventDefault()
    void submit()
  }

  async function submit() {
    if (saving.value) return
    // 比较与提交统一按去掉首尾空格后的内容；未变化时直接退出编辑，不发起保存
    const text = draft.value.trim()
    if (text === props.value.trim()) {
      cancel()
      return
    }
    saving.value = true
    try {
      if (await props.save(text)) editing.value = false
    } finally {
      saving.value = false
    }
  }

  function cancel() {
    if (saving.value) return
    editing.value = false
    emit('cancel')
  }
</script>

<style scoped lang="scss">
  .rule-remark {
    display: flex;
    gap: 4px;
    align-items: center;
    width: 100%;
    min-width: 0;
    font-size: 13px;
    line-height: 32px;
  }

  .remark-label {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }

  .remark-text {
    overflow: hidden;
    color: var(--el-text-color-regular);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .remark-text.is-empty {
    color: var(--el-text-color-placeholder);
  }

  .remark-editor {
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: center;
    max-width: 720px;
  }
</style>
