<!-- 轻量富文本字段：供交付信息「合同修改之处」走 #field 插槽使用。
     只开加粗/斜体/列表/撤销五个按钮，值为 HTML 字符串；空文档回写空串，保证必填校验能拦住 -->
<template>
  <div class="rich-text-field" :class="{ 'is-disabled': disabled }">
    <div
      v-if="editor && !disabled"
      class="rich-text-field__toolbar"
      role="toolbar"
      aria-label="格式工具栏"
    >
      <button
        v-for="btn in buttons"
        :key="btn.key"
        type="button"
        :class="{ active: btn.active?.() }"
        :title="btn.label"
        :aria-label="btn.label"
        :aria-pressed="btn.active ? !!btn.active() : undefined"
        @click="btn.run()"
      >
        {{ btn.text }}
      </button>
    </div>
    <EditorContent :editor="editor" class="rich-text-field__content" />
  </div>
</template>

<script setup lang="ts">
  import { watch, onBeforeUnmount } from 'vue'
  import { useEditor, EditorContent } from '@tiptap/vue-3'
  import StarterKit from '@tiptap/starter-kit'

  defineOptions({ name: 'RichTextField' })

  const props = defineProps<{
    modelValue?: string
    placeholder?: string
    disabled?: boolean
  }>()
  const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

  const editor = useEditor({
    content: props.modelValue || '',
    editable: !props.disabled,
    extensions: [StarterKit],
    editorProps: {
      attributes: {
        'aria-label': props.placeholder || '富文本输入',
        role: 'textbox',
        'aria-multiline': 'true'
      }
    },
    // 空文档 Tiptap 返回 <p></p>，统一回写空串，否则必填校验恒通过
    onUpdate: ({ editor: e }) => emit('update:modelValue', e.isEmpty ? '' : e.getHTML())
  })

  // 外部回填（编辑态载入已有合同）时同步内容；与当前内容一致则跳过，避免光标跳动
  watch(
    () => props.modelValue,
    (val) => {
      const e = editor.value
      if (!e) return
      const next = val || ''
      const cur = e.isEmpty ? '' : e.getHTML()
      if (next !== cur) e.commands.setContent(next, { emitUpdate: false })
    }
  )
  watch(
    () => props.disabled,
    (d) => editor.value?.setEditable(!d)
  )

  const buttons = [
    {
      key: 'bold',
      text: 'B',
      label: '加粗',
      run: () => editor.value?.chain().focus().toggleBold().run(),
      active: () => editor.value?.isActive('bold')
    },
    {
      key: 'italic',
      text: 'I',
      label: '斜体',
      run: () => editor.value?.chain().focus().toggleItalic().run(),
      active: () => editor.value?.isActive('italic')
    },
    {
      key: 'bullet',
      text: '•',
      label: '无序列表',
      run: () => editor.value?.chain().focus().toggleBulletList().run(),
      active: () => editor.value?.isActive('bulletList')
    },
    {
      key: 'ordered',
      text: '1.',
      label: '有序列表',
      run: () => editor.value?.chain().focus().toggleOrderedList().run(),
      active: () => editor.value?.isActive('orderedList')
    },
    { key: 'undo', text: '↶', label: '撤销', run: () => editor.value?.chain().focus().undo().run() }
  ]

  onBeforeUnmount(() => editor.value?.destroy())
</script>

<style lang="scss" scoped>
  .rich-text-field {
    width: 100%;
    border: 1px solid var(--el-border-color);
    border-radius: var(--el-border-radius-base);

    &__toolbar {
      display: flex;
      gap: 4px;
      padding: 4px 6px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      button {
        min-width: 28px;
        height: 24px;
        padding: 0 6px;
        color: var(--el-text-color-regular);
        cursor: pointer;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 4px;

        &:hover,
        &.active {
          color: var(--el-color-primary);
          border-color: var(--el-color-primary-light-5);
        }

        &:focus-visible {
          outline: 2px solid var(--el-color-primary);
        }
      }
    }

    &__content :deep(.ProseMirror) {
      min-height: 96px;
      padding: 6px 11px;
      line-height: 1.6;
      outline: none;

      p {
        margin: 0;
      }
    }

    &.is-disabled {
      background: var(--el-disabled-bg-color);
    }
  }
</style>
