<!-- 开标质疑登记弹窗：对开标过程或结果提出质疑并跟踪回复 -->
<template>
  <ElDialog v-model="visible" title="登记开标质疑" width="600px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElFormItem label="关联投标项目" prop="biddingId">
        <ElSelect
          v-model="form.biddingId"
          placeholder="请选择项目"
          filterable
          :disabled="lockBidding"
          style="width: 100%"
          @change="onBiddingChange"
        >
          <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="质疑内容" prop="content">
        <ElInput
          v-model="form.content"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="记录质疑的事项与理由（10-2000字）"
        />
      </ElFormItem>
      <ElFormItem label="质疑提交时间" prop="submitTime">
        <ElDatePicker
          v-model="form.submitTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="要求回复截止">
        <ElDatePicker
          v-model="form.replyDeadline"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="审核人">
        <ElInput v-model="form.reviewer" maxlength="50" placeholder="处理该质疑的负责人" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addChallenge } from '@/api/biddingReview'
  import { getBiddingList, type Bidding } from '@/api/bidding'

  defineOptions({ name: 'ChallengeForm' })

  const props = defineProps<{
    open: boolean
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  // 由项目详情发起时锁定关联项目，不可更改
  const lockBidding = computed(() => !!props.presetBidding)

  const initialForm = () => ({
    biddingId: undefined as number | undefined,
    biddingName: '',
    content: '',
    submitTime: '',
    replyDeadline: '',
    reviewer: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    content: [
      { required: true, message: '请填写质疑内容', trigger: 'blur' },
      { min: 10, message: '质疑内容至少 10 个字', trigger: 'blur' }
    ],
    submitTime: [{ required: true, message: '请选择质疑提交时间', trigger: 'change' }]
  }

  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
      // 兜底：预设项目不在列表内时补入，保证锁定项正确显示名称
      if (
        props.presetBidding &&
        !biddingOptions.value.some((b) => b.id === props.presetBidding!.id)
      ) {
        biddingOptions.value.unshift({
          id: props.presetBidding.id,
          name: props.presetBidding.name
        } as Bidding)
      }
    } catch {
      biddingOptions.value = props.presetBidding
        ? [{ id: props.presetBidding.id, name: props.presetBidding.name } as Bidding]
        : []
    }
  }

  function onBiddingChange(id: number) {
    const target = biddingOptions.value.find((b) => b.id === id)
    form.biddingName = target?.name || ''
  }

  // 生成零填充的当前时间字符串 YYYY-MM-DD HH:mm:ss
  function formatNow(): string {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadBiddingOptions()
        // 默认质疑提交时间为当天（零填充，匹配 ElDatePicker 的 YYYY-MM-DD HH:mm:ss 格式）
        form.submitTime = formatNow()
        // 由项目详情发起：预填并锁定关联项目
        if (props.presetBidding) {
          form.biddingId = props.presetBidding.id
          form.biddingName = props.presetBidding.name
        }
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      await addChallenge({ ...form })
      ElMessage.success('质疑已登记')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
