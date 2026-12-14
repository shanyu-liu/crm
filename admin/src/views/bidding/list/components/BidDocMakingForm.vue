<!-- 标书制作表单抽屉：按「基本信息 / 时间计划 / 标书附件 / 章节结构 / 备注」分区，
     区块样式复用 DetailSection，与全系统各详情抽屉的区块节奏保持一致 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEdit ? '编辑标书制作' : '新建标书制作'"
    size="1600px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px" class="making-form">
      <!-- 基本信息：项目归属、标书标识与审核状态 -->
      <DetailSection title="基本信息">
        <ElRow :gutter="16">
          <ElCol :span="8">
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
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="标书名称" prop="docName">
              <ElInput v-model="form.docName" maxlength="100" placeholder="请输入标书名称" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="版本号">
              <ElInputNumber
                v-model="form.version"
                :min="1"
                controls-position="right"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="制作负责人" prop="owner">
              <ElSelect
                v-model="form.owner"
                filterable
                placeholder="请选择组织架构人员"
                style="width: 100%"
              >
                <ElOption
                  v-for="user in personOptions"
                  :key="user.value"
                  :label="user.label"
                  :value="user.value"
                  :disabled="user.disabled"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <!-- 审核状态只读：由标书审核页面的审核动作驱动，制作侧不可改 -->
            <ElFormItem label="审核状态">
              <span class="readonly-text">
                {{ reviewStatusText }}
              </span>
            </ElFormItem>
          </ElCol>
          <!-- 协同编辑人放在末行：多选标签会随人数撑高，排在最后不会把同行字段顶歪 -->
          <ElCol :span="24">
            <ElFormItem label="协同编辑人">
              <ElSelect
                fit-input-width
                v-model="form.collaborators"
                multiple
                filterable
                placeholder="请选择组织架构人员"
                style="width: 100%"
              >
                <ElOption
                  v-for="user in personOptions"
                  :key="user.value"
                  :label="user.label"
                  :value="user.value"
                  :disabled="user.disabled"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
        </ElRow>
      </DetailSection>

      <!-- 时间计划：制作周期三个节点 -->
      <DetailSection title="时间计划">
        <ElRow :gutter="16">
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
        </ElRow>
      </DetailSection>

      <!-- 标书附件：独立成区，附件列表与上传提示需要整行宽度
           格式校验/必填项校验及其问题清单已迁至「招投标管理 / 标书审核」页面，
           由审核人在审核时填写；制作侧只在标书区块只读展示结果，不再提供录入 -->
      <DetailSection title="标书附件">
        <BidDocAttachmentField v-model="form.attachments" />
      </DetailSection>

      <!-- 章节结构子表：新增入口收进区块标题右侧，与其他详情区块的操作位一致 -->
      <DetailSection title="章节结构">
        <template #actions>
          <ElButton link type="primary" :icon="Plus" @click="openSectionDialog(null)"
            >添加章节</ElButton
          >
        </template>
        <ElTable :data="form.sections" border empty-text="暂无章节，点击上方添加">
          <ElTableColumn label="序号" type="index" width="60" align="center" />
          <ElTableColumn prop="name" label="章节名称" align="center" show-overflow-tooltip />
          <ElTableColumn prop="owner" label="负责人" width="140" align="center" />
          <ElTableColumn label="操作" width="110" align="left">
            <template #default="{ row, $index }">
              <div class="op-actions">
                <ElButton
                  link
                  type="primary"
                  @click="openSectionDialog(row as BidDocSection, $index)"
                  >编辑</ElButton
                >
                <ElButton link type="danger" @click="removeSection($index)">删除</ElButton>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
      </DetailSection>

      <!-- 备注：独立成区，与上方各区块对齐 -->
      <DetailSection title="备注">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="补充说明标书制作的特殊要求或注意事项"
        />
      </DetailSection>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
    </template>

    <!-- 章节二级弹窗 -->
    <SectionSubDialog
      v-model="sectionDialogVisible"
      :section="editingSection"
      @save="saveSection"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    addMaking,
    updateMaking,
    getMakingList,
    type BidDocMaking,
    type BidDocSection,
    type BidDocAttachment
  } from '@/api/bidDocument'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { buildBidDocPersonOptions } from './bidDocPersonOptions'
  import DetailSection from '@/components/business/DetailSection/index.vue'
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

  // 审核状态只读展示：取自最新一轮审核记录（服务端派生），未提交过审核时显示「未提交」
  const reviewStatusText = computed(() => props.editData?.reviewStatus || '未提交')

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const userOptions = ref<{ id: number; name: string }[]>([])
  const isEdit = computed(() => !!props.editData)
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  const initialForm = () => ({
    id: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    biddingName: '',
    docName: '',
    version: 1,
    owner: '',
    // 审核状态与四个校验字段不进表单模型：它们归审核侧，制作侧只读展示
    collaborators: [] as string[],
    fileName: '',
    attachments: [] as BidDocAttachment[],
    startDate: '',
    planDate: '',
    actualDate: '',
    remark: '',
    sections: [] as BidDocSection[]
  })
  const form = reactive(initialForm())
  const personOptions = computed(() =>
    buildBidDocPersonOptions(userOptions.value, [form.owner, ...form.collaborators])
  )

  async function loadUsers() {
    try {
      userOptions.value = await fetchAllPages((page) => getUserList({ status: 1, ...page }))
    } catch {
      userOptions.value = []
    }
  }

  /**
   * 同项目内「标书名称 + 版本号」判重
   * 一个项目可以有多份标书（商务卷 / 技术卷分册），但同名同版本无法区分，故按组合唯一。
   * 按 form.biddingId 取数而非父级传入的 biddingId：表单里可以切换关联项目，
   * 判重范围必须跟着当前选中的项目走。服务端 addMakingMock / updateMakingMock 同步拦截
   */
  async function validateDocNameUnique() {
    const name = form.docName.trim()
    // 空名交给必填规则，不在这里叠第二条提示
    if (!name || !form.biddingId) return
    const biddingId = form.biddingId
    const list = await fetchAllPages((p) => getMakingList({ biddingId, ...p }))
    const dup = list.some(
      (m: BidDocMaking) =>
        m.id !== form.id &&
        (m.docName || '').trim() === name &&
        Number(m.version ?? 1) === Number(form.version ?? 1)
    )
    if (dup) {
      throw new Error(`本项目已存在同名同版本的标书「${name} V${form.version ?? 1}」`)
    }
  }

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    docName: [
      { required: true, message: '请输入标书名称', trigger: 'blur' },
      {
        trigger: 'blur',
        validator: (_rule, _value, callback) => {
          validateDocNameUnique().then(
            () => callback(),
            (e: Error) => callback(e)
          )
        }
      }
    ],
    owner: [{ required: true, message: '请选择制作负责人', trigger: 'change' }]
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
      biddingOptions.value = await fetchAllPages((p) => getBiddingList(p))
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
        loadUsers()
        if (props.editData) {
          Object.assign(form, {
            id: props.editData.id,
            biddingId: props.editData.biddingId,
            biddingName: props.editData.biddingName,
            docName: props.editData.docName,
            version: props.editData.version ?? 1,
            owner: props.editData.owner || '',
            collaborators: [...(props.editData.collaborators || [])],
            fileName: props.editData.fileName || '',
            attachments: (props.editData.attachments || []).map((a) => ({ ...a })),
            startDate: props.editData.startDate || '',
            planDate: props.editData.planDate || '',
            actualDate: props.editData.actualDate || '',
            remark: props.editData.remark || '',
            sections: (props.editData.sections || []).map((section) => {
              const { status: _legacyStatus, ...cleanSection } = section as BidDocSection & {
                status?: string
              }
              return cleanSection
            })
          })
        } else if (props.presetBidding) {
          form.biddingId = props.presetBidding.id
          form.biddingName = props.presetBidding.name
        }
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  // 判重结论由「名称 + 版本号 + 所属项目」三者共同决定，但校验只能挂在有 prop 的 docName 上，
  // 故改版本号或切项目后主动重校验一次——否则上一条「已存在同名同版本」的提示会僵在旧结论
  watch(
    () => [form.version, form.biddingId],
    () => {
      if (!form.docName.trim()) return
      // 未触碰过该字段时 validateField 不会报错，直接调用即可；校验失败的提示由表单自己渲染
      formRef.value?.validateField('docName').catch(() => {})
    }
  )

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
  /* 各信息区块纵向排列并留统一间距，与详情抽屉的区块节奏一致 */
  .making-form {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  /* 只读字段值：与相邻输入框文本视觉对齐（审核状态由审核侧驱动，此处不可编辑）。
     min-height 取输入框高度，否则纯文本行比同行的输入框矮，两列基线错开 */
  .readonly-text {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    min-height: var(--el-component-size);
    color: var(--el-text-color-regular);
  }
  /* 不可编辑原因的提示图标 */
  .readonly-hint {
    color: var(--el-text-color-placeholder);
    cursor: help;
  }
</style>
