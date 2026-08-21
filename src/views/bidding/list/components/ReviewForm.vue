<!-- 投标复盘表单弹窗：复盘信息 + 改进措施子表（动态增删行） -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEdit ? '编辑投标复盘' : '新建投标复盘'"
    size="960px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElRow :gutter="16">
        <ElCol :span="12">
          <ElFormItem label="关联投标项目" prop="biddingId">
            <ElSelect fit-input-width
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
          <ElFormItem label="复盘类型" prop="reviewType">
            <ElSelect fit-input-width filterable v-model="form.reviewType" placeholder="请选择类型" style="width: 100%">
              <ElOption v-for="t in REVIEW_TYPES" :key="t" :label="t" :value="t" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="复盘项目名称" prop="name">
            <ElInput v-model="form.name" maxlength="100" placeholder="请输入复盘项目名称" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="复盘负责人" prop="owner">
            <ElInput v-model="form.owner" maxlength="50" placeholder="请输入复盘负责人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="复盘计划完成">
            <ElDatePicker
              v-model="form.planEndDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="复盘状态" prop="status">
            <ElSelect fit-input-width filterable v-model="form.status" placeholder="请选择状态" style="width: 100%">
              <ElOption v-for="s in REVIEW_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="评审人">
            <ElInput v-model="form.reviewer" maxlength="50" placeholder="请输入评审人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="评审意见">
            <ElInput
              v-model="form.reviewComment"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="评审人对本次复盘的评审意见"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="核心原因">
            <ElInput
              v-model="form.coreReason"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="中标/未中标核心原因"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="优势分析">
            <ElInput
              v-model="form.advantage"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="本次投标优势分析"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="问题与不足">
            <ElInput
              v-model="form.weakness"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="本次投标问题与不足"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <ElFormItem label="经验沉淀">
        <ElInput
          v-model="form.experience"
          type="textarea"
          :rows="2"
          maxlength="1000"
          placeholder="经验沉淀与知识库录入"
        />
      </ElFormItem>

      <!-- 复盘附件：非必填，支持多附件 -->
      <ElFormItem label="复盘附件">
        <BidDocAttachmentField v-model="form.attachments" />
      </ElFormItem>

      <!-- 改进措施子表：置于表单最下方，作为复盘的行动收口 -->
      <div class="sub-header">
        <span>改进措施与行动计划</span>
        <ElButton type="primary" size="small" :icon="Plus" @click="openImprovementDialog(null)"
          >添加措施</ElButton
        >
      </div>
      <ElTable
        :data="form.improvements"
        size="small"
        border
        empty-text="暂无改进措施，点击上方添加"
      >
        <ElTableColumn label="序号" type="index" width="60" align="center" />
        <ElTableColumn prop="action" label="改进措施" align="center" show-overflow-tooltip />
        <ElTableColumn prop="owner" label="责任人" width="140" align="center" />
        <ElTableColumn prop="deadline" label="计划完成" width="150" align="center" />
        <ElTableColumn prop="status" label="完成状态" width="120" align="center" />
        <ElTableColumn label="操作" width="110" align="left">
          <template #default="{ row, $index }">
            <div class="op-actions">
              <ElButton
                link
                type="primary"
                @click="openImprovementDialog(row as ImprovementItem, $index)"
                >编辑</ElButton
              >
              <ElButton link type="danger" @click="removeImprovement($index)">删除</ElButton>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
    </template>

    <!-- 改进措施二级弹窗 -->
    <ImprovementSubDialog
      v-model="improvementDialogVisible"
      :improvement="editingImprovement"
      @save="saveImprovement"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    addReview,
    updateReview,
    type BiddingReview,
    type ImprovementItem
  } from '@/api/biddingReview'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import type { BidDocAttachment } from '@/api/bidDocument'
  import ImprovementSubDialog from './ImprovementSubDialog.vue'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'

  defineOptions({ name: 'ReviewForm' })

  const props = defineProps<{
    open: boolean
    editData: BiddingReview | null
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const REVIEW_TYPES = ['中标复盘', '未中标复盘']
  const REVIEW_STATUS = ['待复盘', '复盘中', '已完成']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const isEdit = computed(() => !!props.editData)
  // 由项目详情发起新建时锁定关联项目，不可更改
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  const initialForm = () => ({
    id: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    biddingName: '',
    name: '',
    reviewType: '',
    owner: '',
    planEndDate: '',
    status: '待复盘',
    reviewer: '',
    reviewComment: '',
    coreReason: '',
    advantage: '',
    weakness: '',
    experience: '',
    attachments: [] as BidDocAttachment[],
    improvements: [] as ImprovementItem[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    reviewType: [{ required: true, message: '请选择复盘类型', trigger: 'change' }],
    name: [{ required: true, message: '请输入复盘项目名称', trigger: 'blur' }],
    owner: [{ required: true, message: '请输入复盘负责人', trigger: 'blur' }],
    status: [{ required: true, message: '请选择复盘状态', trigger: 'change' }]
  }

  // 改进措施子表：二级弹窗新增/编辑
  const improvementDialogVisible = ref(false)
  const editingImprovement = ref<ImprovementItem | null>(null)
  const editingImprovementIndex = ref(-1)
  /** 打开改进措施弹窗：row 为空表示新增，否则编辑对应行 */
  function openImprovementDialog(row: ImprovementItem | null, index = -1) {
    editingImprovement.value = row ? { ...row } : null
    editingImprovementIndex.value = index
    improvementDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到改进措施子表 */
  function saveImprovement(data: ImprovementItem) {
    if (editingImprovementIndex.value >= 0) {
      form.improvements.splice(editingImprovementIndex.value, 1, data)
    } else {
      form.improvements.push(data)
    }
  }
  function removeImprovement(index: number) {
    form.improvements.splice(index, 1)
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
            name: props.editData.name,
            reviewType: props.editData.reviewType,
            owner: props.editData.owner,
            planEndDate: props.editData.planEndDate || '',
            status: props.editData.status,
            reviewer: props.editData.reviewer || '',
            reviewComment: props.editData.reviewComment || '',
            coreReason: props.editData.coreReason,
            advantage: props.editData.advantage,
            weakness: props.editData.weakness,
            experience: props.editData.experience,
            attachments: props.editData.attachments || [],
            improvements: props.editData.improvements.map((i) => ({
              ...i,
              status: i.status || '未开始'
            }))
          })
        } else if (props.presetBidding) {
          // 由项目详情发起：预填并锁定关联项目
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
      const payload = { ...form }
      if (isEdit.value) {
        await updateReview({ ...payload, id: form.id! })
        ElMessage.success('复盘记录已更新')
      } else {
        await addReview(payload)
        ElMessage.success('复盘记录已创建')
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
    // 与上方复盘附件拉开间距，作为独立收口区块
    margin: 16px 0 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
