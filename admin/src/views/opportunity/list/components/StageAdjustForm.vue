<!-- 商机状态调整弹窗：手动选择目标状态并填写调整原因后提交；「作废」入口（initialStage=8）复用本弹窗，只填作废原因 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isVoidMode ? '作废商机' : '调整商机状态'"
    size="1600px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="90px">
      <ElFormItem label="当前状态">
        <ElTag
          class="business-status-tag"
          :type="stageTagMap[currentStage]?.tagType"
          :style="getBusinessStatusTagStyle(stageTagMap[currentStage]?.color)"
          size="small"
          disable-transitions
        >
          {{ stageTagMap[currentStage]?.label || '-' }}
        </ElTag>
      </ElFormItem>
      <!-- 作废入口已预选作废(8)，不再让用户选目标状态 -->
      <ElFormItem v-if="!isVoidMode" label="目标状态" prop="stage">
        <ElSelect
          fit-input-width
          filterable
          v-model="form.stage"
          placeholder="请选择目标状态"
          style="width: 100%"
        >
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
      <!-- 调整为作废(8)时需填写作废原因（自由填写，不走枚举） -->
      <ElFormItem v-if="needVoidReason" label="作废原因" prop="voidReason">
        <ElInput
          v-model="form.voidReason"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="请填写作废原因"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, nextTick } from 'vue'
  import { getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { adjustOpportunityStage, STAGE_ADJUST_OPTIONS, stageTagMap } from '@/api/opportunity'
  import { trimText, trimmedTextRule } from '@/utils/followFormRules'

  defineOptions({ name: 'StageAdjustForm' })

  const props = defineProps<{
    open: boolean
    opportunityId: number | null
    currentStage: number
    /** 打开时预选的目标状态（单独的「作废」入口传 8） */
    initialStage?: number
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({
    stage: undefined as number | undefined,
    remark: '',
    voidReason: ''
  })
  const form = reactive(initialForm())

  // 目标状态排除当前状态与作废(8)：作废只走单独的「作废」入口，调整状态里不提供
  const selectableOptions = computed(() =>
    STAGE_ADJUST_OPTIONS.filter((s) => s.value !== props.currentStage && s.value !== 8)
  )

  // 仅调整为已输单(6)/已终止(7)时需填写调整原因
  const needRemark = computed(() => form.stage === 6 || form.stage === 7)

  // 调整为作废(8)时需填写作废原因
  const needVoidReason = computed(() => form.stage === 8)

  // 单独的「作废」入口：隐藏目标状态选择，标题与提示改为作废口径
  const isVoidMode = computed(() => props.initialStage === 8)

  const formRules = computed<FormRules>(() => ({
    stage: [{ required: true, message: '请选择目标状态', trigger: 'change' }],
    // 原因去首尾空格后再校验必填，纯空格视为未填
    remark: needRemark.value ? [trimmedTextRule('请填写调整原因')] : [],
    voidReason: needVoidReason.value ? [trimmedTextRule('请填写作废原因')] : []
  }))

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (!val) return
      // 打开时先重置：关闭动画未结束就重新打开时 @closed 不会触发，避免沿用上一次的表单
      Object.assign(form, initialForm())
      // 再带入预选目标状态（如「作废」入口预选 8）
      if (props.initialStage != null) form.stage = props.initialStage
      nextTick(() => formRef.value?.clearValidate())
    }
  )
  watch(visible, (val) => emit('update:open', val))

  // 切换到无需原因的状态时清空原因，避免残留
  watch(needRemark, (val) => {
    if (!val) form.remark = ''
  })

  // 切换离开作废态时清空作废原因，避免残留
  watch(needVoidReason, (val) => {
    if (!val) form.voidReason = ''
  })

  async function handleSubmit() {
    if (!props.opportunityId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await adjustOpportunityStage(props.opportunityId, {
        stage: form.stage!,
        // 原因去首尾空格后提交
        remark: needRemark.value ? trimText(form.remark) : '',
        voidReason: needVoidReason.value ? trimText(form.voidReason) : undefined
      })
      ElMessage.success(isVoidMode.value ? '已作废' : '状态已调整')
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
