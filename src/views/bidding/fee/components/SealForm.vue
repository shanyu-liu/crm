<!-- 用印申请弹窗：填写用印事由/类型/份数/附件，提交后进入审批流程（部门经理→总经理） -->
<template>
  <ElDialog v-model="visible" title="发起用印申请" width="600px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="关联项目" prop="biddingId">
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
      <ElFormItem label="用印类型" prop="sealType">
        <ElSelect v-model="form.sealType" placeholder="请选择用印类型" style="width: 100%">
          <ElOption v-for="t in SEAL_TYPES" :key="t" :label="t" :value="t" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="用印份数" prop="copies">
        <ElInputNumber v-model="form.copies" :min="1" :max="99" style="width: 100%" />
      </ElFormItem>
      <ElFormItem label="用印事由" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="请填写用印事由（10-500字）"
        />
      </ElFormItem>
      <ElFormItem label="附件" prop="attachment">
        <FeeFileField v-model="form.attachment" />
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
  import { addSeal } from '@/api/biddingFee'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import FeeFileField from './FeeFileField.vue'

  defineOptions({ name: 'SealForm' })

  const props = defineProps<{
    open: boolean
    /** 预设关联项目（由项目详情发起时传入，锁定项目不可更改） */
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const SEAL_TYPES = ['公章', '合同专用章', '财务专用章', '法人章']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  // 带预设项目时锁定关联项目选择
  const lockBidding = computed(() => !!props.presetBidding)

  const initialForm = () => ({
    biddingId: undefined as number | undefined,
    biddingName: '',
    sealType: '',
    copies: 1,
    reason: '',
    attachment: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联项目', trigger: 'change' }],
    sealType: [{ required: true, message: '请选择用印类型', trigger: 'change' }],
    copies: [{ required: true, message: '请输入用印份数', trigger: 'blur' }],
    reason: [
      { required: true, message: '请填写用印事由', trigger: 'blur' },
      { min: 10, message: '用印事由至少 10 个字', trigger: 'blur' }
    ],
    attachment: [{ required: true, message: '请填写附件文件名', trigger: 'blur' }]
  }

  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
    } catch {
      biddingOptions.value = []
    }
  }

  function onBiddingChange(id: number) {
    const target = biddingOptions.value.find((b) => b.id === id)
    form.biddingName = target?.name || ''
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadBiddingOptions()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      await addSeal({ ...form })
      ElMessage.success('用印申请已提交')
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
