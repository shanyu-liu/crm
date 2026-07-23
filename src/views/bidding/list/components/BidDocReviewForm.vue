<!-- 标书审核表单弹窗：审核信息 + 审核流程节点子表 + 问题清单子表 -->
<template>
  <ElDialog
    v-model="visible"
    :title="isEdit ? '编辑标书审核' : '新建标书审核'"
    width="840px"
    top="6vh"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElRow :gutter="16">
        <ElCol :span="12">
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
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="关联标书制作">
            <ElSelect
              v-model="form.makingId"
              placeholder="请选择标书制作"
              clearable
              style="width: 100%"
            >
              <ElOption
                v-for="m in makingOptions"
                :key="m.id"
                :label="`${m.docName} V${m.version}`"
                :value="m.id"
              />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="审核版本">
            <ElInputNumber v-model="form.reviewVersion" :min="1" style="width: 100%" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="审核类型" prop="reviewType">
            <ElSelect v-model="form.reviewType" style="width: 100%">
              <ElOption v-for="t in REVIEW_TYPES" :key="t" :label="t" :value="t" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="审核状态" prop="reviewStatus">
            <ElSelect v-model="form.reviewStatus" style="width: 100%">
              <ElOption v-for="s in REVIEW_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="申请人" prop="applicant">
            <ElInput v-model="form.applicant" maxlength="50" placeholder="申请人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="最终审核人">
            <ElInput v-model="form.finalReviewer" maxlength="50" placeholder="最终审核人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="重审次数">
            <ElInputNumber v-model="form.reReviewCount" :min="0" style="width: 100%" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="提交时间">
            <ElDatePicker
              v-model="form.submitTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="计划完成">
            <ElDatePicker
              v-model="form.planDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="实际完成">
            <ElDatePicker
              v-model="form.actualDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="审核意见">
            <ElInput
              v-model="form.reviewSummary"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="审核意见总览"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="审核附件">
            <BidDocAttachmentField v-model="form.attachments" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem v-if="form.reviewStatus === '已驳回'" label="驳回原因">
            <ElInput
              v-model="form.rejectReason"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="驳回原因"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 审核流程节点子表 -->
      <div class="sub-header">
        <span>审核流程节点</span>
        <ElButton type="primary" link :icon="Plus" @click="addNode">添加节点</ElButton>
      </div>
      <ElTable :data="form.reviewFlow" size="small" border empty-text="暂无审核节点">
        <ElTableColumn label="序号" type="index" width="60" align="center" />
        <ElTableColumn label="审核节点">
          <template #default="{ row }">
            <ElInput v-model="row.node" placeholder="节点名称" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="审核人" width="140">
          <template #default="{ row }">
            <ElInput v-model="row.reviewer" placeholder="审核人" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="节点状态" width="130">
          <template #default="{ row }">
            <ElSelect v-model="row.status" style="width: 100%">
              <ElOption v-for="s in NODE_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="70" align="center">
          <template #default="{ $index }">
            <ElButton link type="danger" @click="removeNode($index)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

      <!-- 审核问题清单子表 -->
      <div class="sub-header">
        <span>审核问题清单</span>
        <ElButton type="primary" link :icon="Plus" @click="addIssue">添加问题</ElButton>
      </div>
      <ElTable :data="form.issues" size="small" border empty-text="暂无审核问题">
        <ElTableColumn label="序号" type="index" width="60" align="center" />
        <ElTableColumn label="问题描述">
          <template #default="{ row }">
            <ElInput v-model="row.content" placeholder="问题描述" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="级别" width="120">
          <template #default="{ row }">
            <ElSelect v-model="row.level" style="width: 100%">
              <ElOption v-for="l in ISSUE_LEVEL" :key="l" :label="l" :value="l" />
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="整改责任人" width="130">
          <template #default="{ row }">
            <ElInput v-model="row.owner" placeholder="责任人" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="整改状态" width="120">
          <template #default="{ row }">
            <ElSelect v-model="row.status" style="width: 100%">
              <ElOption v-for="s in ISSUE_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="70" align="center">
          <template #default="{ $index }">
            <ElButton link type="danger" @click="removeIssue($index)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

      <ElFormItem label="备注" class="mt-item">
        <ElInput v-model="form.remark" type="textarea" :rows="2" maxlength="500" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    addDocReview,
    updateDocReview,
    getMakingList,
    type BidDocReview,
    type BidDocReviewNode,
    type BidDocReviewIssue,
    type BidDocMaking,
    type BidDocAttachment,
    BID_DOC_REVIEW_STATUS as REVIEW_STATUS
  } from '@/api/bidDocument'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'

  defineOptions({ name: 'BidDocReviewForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    presetBidding: { id: number; name: string } | null
    editData?: BidDocReview | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const REVIEW_TYPES = ['内部审核', '专家评审', '合规审核']
  const NODE_STATUS = ['待审核', '通过', '驳回']
  const ISSUE_LEVEL = ['严重', '一般', '建议']
  const ISSUE_STATUS = ['待整改', '整改中', '已整改']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const makingOptions = ref<BidDocMaking[]>([])
  const isEdit = computed(() => !!props.editData)
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  const initialForm = () => ({
    id: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    biddingName: '',
    makingId: undefined as number | undefined,
    reviewVersion: 1,
    reviewType: '内部审核',
    reviewStatus: '待审核',
    applicant: '',
    finalReviewer: '',
    reReviewCount: 0,
    submitTime: '',
    planDate: '',
    actualDate: '',
    reviewSummary: '',
    rejectReason: '',
    remark: '',
    attachments: [] as BidDocAttachment[],
    reviewFlow: [] as BidDocReviewNode[],
    issues: [] as BidDocReviewIssue[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    reviewType: [{ required: true, message: '请选择审核类型', trigger: 'change' }],
    reviewStatus: [{ required: true, message: '请选择审核状态', trigger: 'change' }],
    applicant: [{ required: true, message: '请输入申请人', trigger: 'blur' }]
  }

  function addNode() {
    form.reviewFlow.push({ node: '', reviewer: '', status: '待审核' })
  }
  function removeNode(index: number) {
    form.reviewFlow.splice(index, 1)
  }
  function addIssue() {
    form.issues.push({ content: '', level: '一般', owner: '', status: '待整改' })
  }
  function removeIssue(index: number) {
    form.issues.splice(index, 1)
  }

  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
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

  async function loadMakingOptions(biddingId?: number) {
    if (!biddingId) {
      makingOptions.value = []
      return
    }
    try {
      const { data } = await getMakingList({ biddingId, page: 1, pageSize: 100 })
      makingOptions.value = data?.list || []
    } catch {
      makingOptions.value = []
    }
  }

  function onBiddingChange(id: number) {
    const target = biddingOptions.value.find((b) => b.id === id)
    form.biddingName = target?.name || ''
    form.makingId = undefined
    loadMakingOptions(id)
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadBiddingOptions()
        if (props.editData) {
          Object.assign(form, {
            id: props.editData.id,
            biddingId: props.editData.biddingId,
            biddingName: props.editData.biddingName,
            makingId: props.editData.makingId ?? undefined,
            reviewVersion: props.editData.reviewVersion,
            reviewType: props.editData.reviewType,
            reviewStatus: props.editData.reviewStatus,
            applicant: props.editData.applicant || '',
            finalReviewer: props.editData.finalReviewer || '',
            reReviewCount: props.editData.reReviewCount ?? 0,
            submitTime: props.editData.submitTime || '',
            planDate: props.editData.planDate || '',
            actualDate: props.editData.actualDate || '',
            reviewSummary: props.editData.reviewSummary || '',
            rejectReason: props.editData.rejectReason || '',
            remark: props.editData.remark || '',
            attachments: (props.editData.attachments || []).map((a) => ({ ...a })),
            reviewFlow: (props.editData.reviewFlow || []).map((n) => ({ ...n })),
            issues: (props.editData.issues || []).map((i) => ({ ...i }))
          })
          loadMakingOptions(props.editData.biddingId)
        } else if (props.presetBidding) {
          form.biddingId = props.presetBidding.id
          form.biddingName = props.presetBidding.name
          loadMakingOptions(props.presetBidding.id)
        }
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      const payload = { ...form }
      if (isEdit.value) {
        await updateDocReview({ ...payload, id: form.id! })
        ElMessage.success('标书审核已更新')
      } else {
        await addDocReview(payload)
        ElMessage.success('标书审核已创建')
      }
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

<style lang="scss" scoped>
  .sub-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 4px 0 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
  .mt-item {
    margin-top: 16px;
  }
</style>
