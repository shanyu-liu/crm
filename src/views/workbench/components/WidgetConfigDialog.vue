<!-- 挂件配置弹窗：设置待办挂件的默认关系维度、业务域与自定义标题 -->
<template>
  <ElDialog
    :model-value="open"
    title="配置挂件"
    width="420px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
  >
    <ElForm label-width="88px" label-position="right">
      <ElFormItem label="默认关系">
        <ElSelect v-model="form.relation" class="full-width">
          <ElOption
            v-for="opt in RELATION_OPTIONS"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="默认业务域">
        <ElSelect v-model="form.domain" class="full-width">
          <ElOption label="全部业务域" value="all" />
          <ElOption
            v-for="d in DOMAIN_CONFIGS"
            :key="d.key"
            :label="d.label"
            :value="d.key"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="自定义标题">
        <ElInput
          v-model="form.title"
          placeholder="留空则用默认名「待办收件箱」"
          maxlength="20"
          clearable
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" @click="handleSave">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // 配置弹窗：打开时把已有配置回填到表单，保存时上抛归一化后的配置
  import { reactive, watch } from 'vue'
  import { DOMAIN_CONFIGS } from '../workbench'
  import type { TodoWidgetConfig } from '@/types/workbench-widget'

  const props = defineProps<{
    /** 弹窗显隐 */
    open: boolean
    /** 当前挂件实例已有配置 */
    config?: TodoWidgetConfig
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    save: [config: TodoWidgetConfig]
  }>()

  /** 关系维度选项 */
  const RELATION_OPTIONS = [
    { label: '待我处理', value: 'assignee' as const },
    { label: '我派发的', value: 'assigner' as const },
    { label: '抄送我的', value: 'cc' as const },
    { label: '全部', value: 'all' as const }
  ]

  // 表单：默认全部关系 + 全部业务域 + 无自定义标题
  const form = reactive<Required<TodoWidgetConfig>>({
    relation: 'all',
    domain: 'all',
    title: ''
  })

  // 打开时回填已有配置（缺省用默认值）
  watch(
    () => props.open,
    (opened) => {
      if (!opened) return
      form.relation = props.config?.relation ?? 'all'
      form.domain = props.config?.domain ?? 'all'
      form.title = props.config?.title ?? ''
    },
    { immediate: true }
  )

  function handleSave() {
    // 标题去除首尾空白，避免存入纯空格
    emit('save', {
      relation: form.relation,
      domain: form.domain,
      title: form.title.trim()
    })
  }
</script>

<style lang="scss" scoped>
  .full-width {
    width: 100%;
  }
</style>
