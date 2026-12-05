<!-- 标书审核处理抽屉：展示审核信息与节点流程，由当前节点审核人填写校验结果并作出通过/驳回结论 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    title="审核标书"
    size="1600px"
    @update:model-value="$emit('update:open', $event)"
  >
    <template v-if="review">
      <!-- 审核信息：只读展示，均取自审核记录 -->
      <DetailSection title="审核信息">
        <DetailDescriptions :column="3">
          <ElDescriptionsItem label="关联招投标项目">{{
            review.biddingName || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="标书名称">{{ review.docName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="审核版本">V{{ review.reviewVersion }}</ElDescriptionsItem>
          <ElDescriptionsItem label="审核类型">{{ review.reviewType || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请人">{{ review.applicant || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="提交时间">{{ review.submitTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="计划完成">{{ review.planDate || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="重审次数">{{ review.reReviewCount ?? 0 }}</ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
      <!-- 审核流程：串行多节点，激活节点在数据上唯一（状态为「待审核」的那个） -->
      <DetailSection title="审核流程">
        <ElTable :data="review.reviewFlow || []" border>
          <ElTableColumn prop="nodeOrder" label="序号" width="70" align="center" />
          <ElTableColumn prop="node" label="审核节点" min-width="130" align="center" />
          <ElTableColumn prop="role" label="审核角色" width="110" align="center" />
          <ElTableColumn prop="reviewer" label="审核人" width="110" align="center" />
          <ElTableColumn prop="status" label="节点状态" width="100" align="center">
            <template #default="{ row }">
              <ElTag :type="nodeTagType(row.status)" size="small" disable-transitions>
                {{ row.status }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="comment" label="审核意见" min-width="160" align="center">
            <template #default="{ row }">{{ row.comment || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="handledAt" label="处理时间" width="170" align="center">
            <template #default="{ row }">{{ row.handledAt || '-' }}</template>
          </ElTableColumn>
        </ElTable>
      </DetailSection>
      <!-- 审核处理：仅当前节点审核人可填。四个校验字段本轮从制作侧迁入，由审核人填写 -->
      <DetailSection v-if="canHandle" title="审核处理">
        <ElForm label-width="120px">
          <ElFormItem label="审核结论" required>
            <ElRadioGroup v-model="result">
              <ElRadio value="通过">通过</ElRadio>
              <ElRadio value="驳回">驳回</ElRadio>
            </ElRadioGroup>
          </ElFormItem>
        </ElForm>
        <!-- v-if 保证每次打开重新挂载，触发引擎清空回填 -->
        <DynamicFormRuntime
          v-if="open"
          ref="runtimeRef"
          menu="bidding"
          sub-page="bidding_doc_review"
          sub-module="review_handle"
          label-width="120px"
          :extra-options="extraOptions"
          :hidden-codes="hiddenCodes"
          :disabled-codes="disabledCodes"
          @field-change="onFieldChange"
        />
      </DetailSection>
      <!-- 非当前节点审核人：只读展示本轮已填的校验结果 -->
      <!-- 字段/顺序/标签与审核处理表单同一编排（review_handle），清单类按同位置联动规则显隐 -->
      <DetailSection v-else title="校验与审核结果">
        <DynamicDetail
          presentation="summary"
          menu="bidding"
          sub-page="bidding_doc_review"
          sub-module="review_handle"
          :entity="review as unknown as Record<string, unknown>"
          :column="3"
          label-width="120px"
          :hidden-codes="readonlyHiddenCodes"
          linkage
        />
      </DetailSection>
    </template>
    <template #footer>
      <ElButton @click="$emit('update:open', false)">取消</ElButton>
      <ElButton v-if="canHandle" type="primary" :loading="submitting" @click="handleSubmit">
        提交审核结论
      </ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { ref, computed, watch, nextTick } from 'vue'
  import { ElMessage } from 'element-plus'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import {
    handleReviewNode,
    BID_CHECK_STATUS,
    type BidDocReview,
    type BidDocReviewNode
  } from '@/api/bidDocument'

  const props = defineProps<{
    open: boolean
    review: BidDocReview | null
    /** 当前登录人 ID：判定是否为激活节点审核人 */
    currentUserId: number | null
  }>()
  const emit = defineEmits<{
    (e: 'update:open', v: boolean): void
    (e: 'success'): void
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const result = ref<'通过' | '驳回'>('通过')

  // 每次打开重置结论，避免上次选的「驳回」残留到下一条记录
  watch(
    () => props.open,
    (open) => {
      if (!open) return
      result.value = '通过'
      nextTick(() => {
        runtimeRef.value?.setField('formatCheckStatus', '通过')
        runtimeRef.value?.setField('requiredCheckStatus', '通过')
      })
    }
  )

  /** 当前激活节点：状态为「待审核」的那个（数据上唯一，不靠最小序号派生） */
  const activeNode = computed<BidDocReviewNode | null>(
    () => (props.review?.reviewFlow || []).find((n) => n.status === '待审核') || null
  )

  // 可处理：本轮在途 + 登录人是激活节点审核人（真实后端须再校验一次，不信任前端）
  const canHandle = computed(() => {
    const node = activeNode.value
    if (!node || props.currentUserId == null) return false
    return node.reviewerId === props.currentUserId
  })

  /** 节点状态配色：通过 success / 驳回 danger / 待审核 warning / 未开始 info */
  function nodeTagType(status: string) {
    if (status === '通过') return 'success'
    if (status === '驳回') return 'danger'
    if (status === '待审核') return 'warning'
    return 'info'
  }

  /**
   * 两个校验状态的可选值（固定枚举非字典项，注入引擎避免走 loadDictItems 取空）
   * 「未校验」是记录的初始态而非审核人可作出的结论，不进下拉；
   * 结论为「通过」时也不允许选「不通过」——两者同时成立自相矛盾
   */
  const checkStatusOptions = computed<FieldOption[]>(() =>
    BID_CHECK_STATUS.filter(
      (v) => v !== '未校验' && !(result.value === '通过' && v === '不通过')
    ).map((v) => ({ label: v, value: v }))
  )
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    formatCheckStatus: checkStatusOptions.value,
    requiredCheckStatus: checkStatusOptions.value
  }))
  const disabledCodes = computed(() =>
    result.value === '通过' ? ['formatCheckStatus', 'requiredCheckStatus'] : []
  )

  /**
   * 按审核结论决定驳回原因的显隐
   * 走 hiddenCodes 而非引擎联动规则：规则的源字段必须是本位置的编排字段，
   * 而「审核结论」是引擎外的页面状态，规则条件表达不了
   * （两个清单的显隐反过来——源就是本位置的校验状态字段，故交给联动规则 14/15）
   */
  /**
   * 只读态条件字段：与表单 hiddenCodes 同口径，但判据取已落库的本轮结果——
   * 驳回原因仅驳回后出现
   */
  const readonlyHiddenCodes = computed(() => {
    const r = props.review
    const codes: string[] = []
    if (!r?.rejectReason) codes.push('rejectReason')
    return codes
  })

  const hiddenCodes = computed(() => {
    const codes: string[] = []
    // 通过时无驳回原因可填
    if (result.value === '通过') codes.push('rejectReason')
    return codes
  })

  // 结论切到「通过」时清掉互斥残留：已选的「不通过」与已填的驳回原因都不该带进通过结论
  watch(result, (val) => {
    const rt = runtimeRef.value
    if (!rt) return
    if (val !== '通过') return
    const model = rt.getModel()
    // 清「不通过」会连带触发下面的清单清空（两处都置空，不依赖执行顺序）
    if (model.formatCheckStatus === '不通过') {
      rt.setField('formatCheckStatus', undefined)
      rt.setField('formatIssues', '')
    }
    if (model.requiredCheckStatus === '不通过') {
      rt.setField('requiredCheckStatus', undefined)
      rt.setField('missingList', '')
    }
    rt.setField('rejectReason', '')
  })

  /**
   * 校验状态改为非「不通过」时清空对应清单
   * 联动规则只把字段从渲染列表里剔除，model 里的值仍在——不清则已填的问题清单
   * 会跟着「通过」的结论一起提交上去
   */
  function onFieldChange(dictCode: string, value: unknown) {
    if (value === '不通过') return
    if (dictCode === 'formatCheckStatus') runtimeRef.value?.setField('formatIssues', '')
    else if (dictCode === 'requiredCheckStatus') runtimeRef.value?.setField('missingList', '')
  }

  /** 提交审核结论：条件必填由页面校验（引擎无条件必填能力） */
  async function handleSubmit() {
    const rt = runtimeRef.value
    const node = activeNode.value
    if (!props.review || !node || !rt) return
    if (!(await rt.validate())) return
    const model = rt.getModel()
    const formatCheckStatus = (model.formatCheckStatus as string) || ''
    const requiredCheckStatus = (model.requiredCheckStatus as string) || ''
    // 清单整项在校验状态非「不通过」时已隐藏，model 残留不带进提交负载
    const formatIssues = formatCheckStatus === '不通过' ? (model.formatIssues as string) || '' : ''
    const missingList = requiredCheckStatus === '不通过' ? (model.missingList as string) || '' : ''
    // 结论为通过时驳回原因整项已隐藏，即便 model 里有残留也不带进提交负载
    const rejectReason = result.value === '驳回' ? (model.rejectReason as string) || '' : ''
    if (!formatCheckStatus || !requiredCheckStatus) {
      ElMessage.warning('请先填写格式校验与必填项校验结果')
      return
    }
    // 结论与校验结果互斥兜底：下拉已按结论过滤掉「不通过」，此处防规则被改后漏网
    if (
      result.value === '通过' &&
      (formatCheckStatus === '不通过' || requiredCheckStatus === '不通过')
    ) {
      ElMessage.warning('结论为通过时，格式校验与必填项校验不可为「不通过」')
      return
    }
    // 以下两条与联动规则（dictionaryLinkage 种子 12/13）同口径，规则被停用时仍能拦住
    if (formatCheckStatus === '不通过' && !formatIssues) {
      ElMessage.warning('格式校验不通过时必须填写格式校验问题清单')
      return
    }
    if (requiredCheckStatus === '不通过' && !missingList) {
      ElMessage.warning('必填项校验不通过时必须填写缺漏必填项清单')
      return
    }
    if (result.value === '驳回' && !rejectReason) {
      ElMessage.warning('驳回时必须填写驳回原因')
      return
    }
    try {
      submitting.value = true
      await handleReviewNode({
        id: props.review.id,
        nodeOrder: node.nodeOrder,
        result: result.value,
        operatorId: props.currentUserId as number,
        comment: (model.reviewSummary as string) || '',
        rejectReason,
        reviewSummary: (model.reviewSummary as string) || '',
        formatCheckStatus,
        formatIssues,
        requiredCheckStatus,
        missingList,
      })
      ElMessage.success(result.value === '通过' ? '已通过' : '已驳回')
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>
