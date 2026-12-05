<!-- 开标质疑登记弹窗：对开标过程或结果提出质疑并跟踪回复 -->
<template>
  <ElDrawer v-model="visible" title="登记开标质疑" size="1600px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElFormItem label="关联投标项目" prop="biddingId">
        <ElSelect
          fit-input-width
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
      <!-- 质疑提交时间由系统在提交时自动生成，不提供手动选择 -->
      <ElFormItem label="要求回复截止">
        <ElDatePicker
          v-model="form.replyDeadline"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="审核人" prop="reviewerId">
        <ElSelect
          v-model="form.reviewerId"
          filterable
          placeholder="请选择组织架构人员"
          style="width: 100%"
          @change="onReviewerChange"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </ElFormItem>
      <!-- 质疑附件：非必填，支持多附件 -->
      <ElFormItem label="质疑附件">
        <BidDocAttachmentField v-model="form.attachments" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addChallenge } from '@/api/biddingReview'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import type { BidDocAttachment } from '@/api/bidDocument'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'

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
  const userOptions = ref<{ id: number; name: string }[]>([])
  // 由项目详情发起时锁定关联项目，不可更改
  const lockBidding = computed(() => !!props.presetBidding)

  const initialForm = () => ({
    biddingId: undefined as number | undefined,
    biddingName: '',
    content: '',
    submitTime: '',
    replyDeadline: '',
    reviewer: '',
    reviewerId: undefined as number | undefined,
    attachments: [] as BidDocAttachment[]
  })
  const form = reactive(initialForm())

  function onReviewerChange(id: number) {
    form.reviewer = userOptions.value.find((u) => u.id === id)?.name || ''
  }

  async function loadUsers() {
    try {
      userOptions.value = await fetchAllPages((p) => getUserList({ status: 1, ...p }))
    } catch {
      userOptions.value = []
    }
  }

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    reviewerId: [{ required: true, message: '请选择审核人', trigger: 'change' }],
    content: [
      { required: true, message: '请填写质疑内容', trigger: 'blur' },
      { min: 10, message: '质疑内容至少 10 个字', trigger: 'blur' }
    ]
  }

  async function loadBiddingOptions() {
    try {
      biddingOptions.value = await fetchAllPages((p) => getBiddingList(p))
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
        loadUsers()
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
      // 质疑提交时间由系统在提交时自动生成，不由用户选择
      await addChallenge({ ...form, submitTime: formatNow() })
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
