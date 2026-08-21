<!-- 标书制作表单弹窗：制作信息 + 章节结构子表 + 格式/必填项校验 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEdit ? '编辑标书制作' : '新建标书制作'"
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
          <ElFormItem label="标书名称" prop="docName">
            <ElInput v-model="form.docName" maxlength="100" placeholder="请输入标书名称" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="版本号">
            <ElInputNumber v-model="form.version" :min="1" style="width: 100%" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="制作负责人" prop="owner">
            <ElInput v-model="form.owner" maxlength="50" placeholder="制作负责人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="制作状态" prop="makingStatus">
            <ElSelect fit-input-width filterable v-model="form.makingStatus" style="width: 100%">
              <ElOption v-for="s in MAKING_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="协同编辑人">
            <ElSelect fit-input-width
              v-model="form.collaborators"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="输入后回车添加"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="审核状态" prop="reviewStatus">
            <ElSelect fit-input-width filterable v-model="form.reviewStatus" style="width: 100%">
              <ElOption v-for="s in REVIEW_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="开始时间">
            <ElDatePicker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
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
        <ElCol :span="12">
          <ElFormItem label="格式校验状态">
            <ElSelect fit-input-width filterable v-model="form.formatCheckStatus" style="width: 100%">
              <ElOption v-for="s in CHECK_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="必填项校验状态">
            <ElSelect fit-input-width filterable v-model="form.requiredCheckStatus" style="width: 100%">
              <ElOption v-for="s in CHECK_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="格式问题清单">
            <ElInput
              v-model="form.formatIssues"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="格式校验发现的问题"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="缺漏清单">
            <ElInput
              v-model="form.missingList"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="必填项校验缺漏内容"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="标书附件">
            <BidDocAttachmentField v-model="form.attachments" />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 章节结构子表 -->
      <div class="sub-header">
        <span>章节结构</span>
        <ElButton type="primary" size="small" :icon="Plus" @click="openSectionDialog(null)"
          >添加章节</ElButton
        >
      </div>
      <ElTable :data="form.sections" size="small" border empty-text="暂无章节，点击上方添加">
        <ElTableColumn label="序号" type="index" width="60" align="center" />
        <ElTableColumn prop="name" label="章节名称" align="center" show-overflow-tooltip />
        <ElTableColumn prop="owner" label="负责人" width="140" align="center" />
        <ElTableColumn prop="status" label="状态" width="130" align="center" />
        <ElTableColumn label="操作" width="110" align="left">
          <template #default="{ row, $index }">
            <div class="op-actions">
              <ElButton link type="primary" @click="openSectionDialog(row as BidDocSection, $index)"
                >编辑</ElButton
              >
              <ElButton link type="danger" @click="removeSection($index)">删除</ElButton>
            </div>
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

    <!-- 章节二级弹窗 -->
    <SectionSubDialog v-model="sectionDialogVisible" :section="editingSection" @save="saveSection" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    addMaking,
    updateMaking,
    type BidDocMaking,
    type BidDocSection,
    type BidDocAttachment,
    BID_DOC_REVIEW_STATUS as REVIEW_STATUS
  } from '@/api/bidDocument'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'
  import SectionSubDialog from './SectionSubDialog.vue'

  defineOptions({ name: 'BidDocMakingForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    presetBidding: { id: number; name: string } | null
    editData?: BidDocMaking | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const MAKING_STATUS = ['待制作', '制作中', '待审核', '已完成']
  const CHECK_STATUS = ['未校验', '通过', '不通过']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const isEdit = computed(() => !!props.editData)
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  const initialForm = () => ({
    id: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    biddingName: '',
    docName: '',
    version: 1,
    owner: '',
    makingStatus: '待制作',
    reviewStatus: '待审核',
    collaborators: [] as string[],
    fileName: '',
    attachments: [] as BidDocAttachment[],
    startDate: '',
    planDate: '',
    actualDate: '',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '',
    remark: '',
    sections: [] as BidDocSection[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    docName: [{ required: true, message: '请输入标书名称', trigger: 'blur' }],
    owner: [{ required: true, message: '请输入制作负责人', trigger: 'blur' }],
    makingStatus: [{ required: true, message: '请选择制作状态', trigger: 'change' }]
  }

  // 章节子表：二级弹窗新增/编辑
  const sectionDialogVisible = ref(false)
  const editingSection = ref<BidDocSection | null>(null)
  const editingSectionIndex = ref(-1)
  /** 打开章节弹窗：row 为空表示新增，否则编辑对应行 */
  function openSectionDialog(row: BidDocSection | null, index = -1) {
    editingSection.value = row ? { ...row } : null
    editingSectionIndex.value = index
    sectionDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到章节子表 */
  function saveSection(data: BidDocSection) {
    if (editingSectionIndex.value >= 0) {
      form.sections.splice(editingSectionIndex.value, 1, data)
    } else {
      form.sections.push(data)
    }
  }
  function removeSection(index: number) {
    form.sections.splice(index, 1)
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
            docName: props.editData.docName,
            version: props.editData.version ?? 1,
            owner: props.editData.owner || '',
            makingStatus: props.editData.makingStatus,
            reviewStatus: props.editData.reviewStatus || '待审核',
            collaborators: [...(props.editData.collaborators || [])],
            fileName: props.editData.fileName || '',
            attachments: (props.editData.attachments || []).map((a) => ({ ...a })),
            startDate: props.editData.startDate || '',
            planDate: props.editData.planDate || '',
            actualDate: props.editData.actualDate || '',
            formatCheckStatus: props.editData.formatCheckStatus || '未校验',
            formatIssues: props.editData.formatIssues || '',
            requiredCheckStatus: props.editData.requiredCheckStatus || '未校验',
            missingList: props.editData.missingList || '',
            remark: props.editData.remark || '',
            sections: (props.editData.sections || []).map((s) => ({ ...s }))
          })
        } else if (props.presetBidding) {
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
        await updateMaking({ ...payload, id: form.id! })
        ElMessage.success('标书制作已更新')
      } else {
        await addMaking(payload)
        ElMessage.success('标书制作已创建')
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
