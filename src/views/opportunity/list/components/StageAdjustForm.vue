<!-- 商机状态调整弹窗：手动选择目标状态并填写调整原因后提交 -->
<template>
  <ElDrawer v-model="visible" title="调整商机状态" size="960px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="90px">
      <ElFormItem label="当前状态">
        <ElTag :type="stageTagMap[currentStage]?.tagType" size="small" disable-transitions>
          {{ stageTagMap[currentStage]?.label || '-' }}
        </ElTag>
      </ElFormItem>
      <ElFormItem label="目标状态" prop="stage">
        <ElSelect fit-input-width filterable v-model="form.stage" placeholder="请选择目标状态" style="width: 100%">
          <ElOption
            v-for="s in selectableOptions"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </ElFormItem>
      <!-- 仅调整为已输单/已终止时需填写调整原因 -->
      <ElFormItem v-if="needRemark" label="调整原因" prop="remark">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          placeholder="请填写状态调整原因"
        />
      </ElFormItem>
      <!-- 调整为无效(8)时需选择无效原因，可补充原因说明 -->
      <template v-if="needInvalidReason">
        <ElFormItem label="无效原因" prop="invalidReason">
          <ElSelect fit-input-width filterable
            v-model="form.invalidReason"
            placeholder="请选择无效原因"
            style="width: 100%"
          >
            <ElOption
              v-for="r in INVALID_REASON_OPTIONS"
              :key="r.value"
              :label="r.label"
              :value="r.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="原因说明">
          <ElInput
            v-model="form.invalidReasonDesc"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="补充说明作废依据"
          />
        </ElFormItem>
      </template>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    adjustOpportunityStage,
    STAGE_ADJUST_OPTIONS,
    INVALID_REASON_OPTIONS,
    stageTagMap
  } from '@/api/opportunity'

  defineOptions({ name: 'StageAdjustForm' })

  const props = defineProps<{
    open: boolean
    opportunityId: number | null
    currentStage: number
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({
    stage: undefined as number | undefined,
    remark: '',
    invalidReason: undefined as number | undefined,
    invalidReasonDesc: ''
  })
  const form = reactive(initialForm())

  // 目标状态排除当前状态，避免调整为相同状态
  const selectableOptions = computed(() =>
    STAGE_ADJUST_OPTIONS.filter((s) => s.value !== props.currentStage)
  )

  // 仅调整为已输单(6)/已终止(7)时需填写调整原因
  const needRemark = computed(() => form.stage === 6 || form.stage === 7)

  // 调整为无效(8)时需选择无效原因
  const needInvalidReason = computed(() => form.stage === 8)

  const formRules = computed<FormRules>(() => ({
    stage: [{ required: true, message: '请选择目标状态', trigger: 'change' }],
    remark: needRemark.value
      ? [{ required: true, message: '请填写调整原因', trigger: 'blur' }]
      : [],
    invalidReason: needInvalidReason.value
      ? [{ required: true, message: '请选择无效原因', trigger: 'change' }]
      : []
  }))

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  // 切换到无需原因的状态时清空原因，避免残留
  watch(needRemark, (val) => {
    if (!val) form.remark = ''
  })

  // 切换离开无效态时清空无效原因，避免残留
  watch(needInvalidReason, (val) => {
    if (!val) {
      form.invalidReason = undefined
      form.invalidReasonDesc = ''
    }
  })

  async function handleSubmit() {
    if (!props.opportunityId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await adjustOpportunityStage(props.opportunityId, {
        stage: form.stage!,
        remark: needRemark.value ? form.remark : '',
        invalidReason: needInvalidReason.value ? form.invalidReason : undefined,
        invalidReasonDesc: needInvalidReason.value ? form.invalidReasonDesc : undefined
      })
      ElMessage.success('状态已调整')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
