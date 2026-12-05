<!-- 立项审批处理抽屉：展示审批单与节点流程，当前节点审批人（或超级管理员）作出通过/驳回结论 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    :title="canHandle ? '立项审批' : '立项审批详情'"
    size="1600px"
    @update:model-value="$emit('update:open', $event)"
    @closed="resetForm"
  >
    <template v-if="approval">
      <!-- 审批信息：项目字段取项目现值，可点项目名称查看完整项目详情 -->
      <DetailSection title="审批信息">
        <template #tag>
          <ElTag :type="statusTagType(approval.status)" size="small" disable-transitions>
            {{ approval.status }}
          </ElTag>
        </template>
        <DetailDescriptions :column="3">
          <ElDescriptionsItem label="审批单号">{{ approval.serialNo }}</ElDescriptionsItem>
          <ElDescriptionsItem label="项目编号">{{
            approval.biddingCode || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="项目名称">
            <ElButton link type="primary" @click="$emit('view-bidding', approval.biddingId)">{{
              approval.biddingName || '查看项目'
            }}</ElButton>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="所属客户"
            >{{ approval.customerName || '-'
            }}<CustomerGradeTag :customer-id="approval.customerId" :grade="approval.customerGrade"
          /></ElDescriptionsItem>
          <ElDescriptionsItem label="立项方式">{{ approval.createType || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="标的性质">{{ approval.bidType || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="项目预算(万元)">{{
            approval.budget != null ? approval.budget.toLocaleString() : '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="投标负责人">{{
            approval.ownerName || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="提交人">{{ approval.submitter || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="提交时间">{{ approval.submitTime || '-' }}</ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
      <!-- 审批流程：两节点串行，激活节点唯一（结果为「审批中」的那个） -->
      <DetailSection title="审批流程">
        <ElTable :data="approval.nodes" border>
          <ElTableColumn prop="seq" label="序号" width="70" align="center" />
          <ElTableColumn prop="nodeName" label="审批节点" min-width="130" align="center" />
          <ElTableColumn prop="approverName" label="审批人" width="110" align="center" />
          <ElTableColumn label="节点结果" width="100" align="center">
            <template #default="{ row }">
              <ElTag :type="nodeTagType(row.result)" size="small" disable-transitions>
                {{ row.result }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="审批意见" min-width="180" align="center">
            <template #default="{ row }">{{ row.comment || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="处理人" width="110" align="center">
            <template #default="{ row }">{{ row.handler || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="处理时间" width="170" align="center">
            <template #default="{ row }">{{ row.time || '-' }}</template>
          </ElTableColumn>
        </ElTable>
      </DetailSection>
      <!-- 审批处理：仅当前节点审批人或超级管理员可见（服务端同口径校验） -->
      <DetailSection v-if="canHandle" :title="`审批处理（${approval.currentNode}）`">
        <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
          <ElFormItem label="审批结论" prop="result">
            <ElRadioGroup v-model="form.result">
              <ElRadio value="通过">通过</ElRadio>
              <ElRadio value="驳回">驳回</ElRadio>
            </ElRadioGroup>
          </ElFormItem>
          <ElFormItem label="审批意见" prop="comment">
            <ElInput
              v-model="form.comment"
              type="textarea"
              :rows="3"
              maxlength="500"
              show-word-limit
              :placeholder="form.result === '驳回' ? '请填写驳回原因' : '请填写审批意见（选填）'"
            />
          </ElFormItem>
        </ElForm>
      </DetailSection>
    </template>
    <template v-if="canHandle" #footer>
      <ElButton @click="$emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { handleInitApproval, type BiddingInitApproval } from '@/api/biddingInitApproval'
  import DetailSection from '@/components/business/DetailSection/index.vue'

  defineOptions({ name: 'InitApprovalDrawer' })

  /** 超级管理员可代任一节点处理（与服务端同口径） */
  const SUPER_ADMIN_ID = 1

  const props = defineProps<{
    open: boolean
    approval: BiddingInitApproval | null
    currentUserId: number | null
  }>()
  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
    'view-bidding': [biddingId: number]
  }>()

  // 当前登录人能否处理：审批单在途，且为当前节点审批人或超级管理员
  const canHandle = computed(() => {
    const a = props.approval
    if (!a || a.currentApproverId == null || props.currentUserId == null) return false
    return a.currentApproverId === props.currentUserId || props.currentUserId === SUPER_ADMIN_ID
  })

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({ result: '通过' as '通过' | '驳回', comment: '' })
  const rules: FormRules = {
    result: [{ required: true, message: '请选择审批结论', trigger: 'change' }],
    // 驳回必须写明原因，便于提交人整改后重新提交
    comment: [
      {
        validator: (_r, v, cb) =>
          form.result === '驳回' && !String(v ?? '').trim()
            ? cb(new Error('驳回时请填写审批意见'))
            : cb(),
        trigger: 'blur'
      }
    ]
  }

  /** 审批单状态配色 */
  function statusTagType(status: string) {
    if (status === '审批通过') return 'success'
    if (status === '已驳回') return 'danger'
    if (status === '审批中') return 'warning'
    return 'primary'
  }

  /** 节点结果配色 */
  function nodeTagType(result: string) {
    if (result === '通过') return 'success'
    if (result === '退回') return 'danger'
    if (result === '审批中') return 'warning'
    return 'info'
  }

  /** 关闭后重置表单，避免下次打开残留上一单的结论 */
  function resetForm() {
    form.result = '通过'
    form.comment = ''
    formRef.value?.clearValidate()
  }

  /** 提交审批结论 */
  async function handleSubmit() {
    if (!props.approval || props.currentUserId == null) return
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid) return
    submitting.value = true
    try {
      await handleInitApproval({
        id: props.approval.id,
        result: form.result,
        comment: form.comment.trim(),
        operatorId: props.currentUserId
      })
      ElMessage.success(form.result === '通过' ? '已审批通过' : '已驳回')
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      ElMessage.error(error?.message || '审批处理失败')
    } finally {
      submitting.value = false
    }
  }
</script>
