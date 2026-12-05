<!-- 经营费用报销申请抽屉（日常报销 / 公摊报销，按 2026-10-16 两张截图）：
     基本信息 → 冲销明细（冲销金额 ≤ 可冲销金额）→ 收款人明细（固定「1111不需支付」）→ 报销明细 → 其他。
     报销明细含税合计须等于冲销金额；公摊另有批量导入（模板下载 / 导入）。
     布局对齐转项目成本抽屉：底部「保存」存草稿（按费用 + 报销类型，下次打开回填）、「提交」校验后提交审批 -->
<template>
  <!-- 挂在列表行操作单元格里：须 append-to-body，否则被表格固定列 / 筛选栏层级盖住 -->
  <ElDrawer
    :model-value="open"
    size="1600px"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:open', $event)"
  >
    <template #header>
      <span class="drawer-title">{{ type }}申请</span>
    </template>

    <div v-loading="loading" class="drawer-body">
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="150px">
        <section class="form-section">
          <h3 class="section-title">基本信息</h3>
          <ElRow :gutter="16">
            <ElCol :span="8">
              <ElFormItem label="部门" prop="deptId">
                <ElTreeSelect
                  v-model="form.deptId"
                  :data="deptTree"
                  :props="DEPT_PROPS"
                  node-key="id"
                  check-strictly
                  filterable
                  clearable
                  class="full"
                />
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="报销人" prop="reimburserId">
                <ElSelect v-model="form.reimburserId" filterable class="full">
                  <ElOption v-for="u in users" :key="u.id" :label="u.name" :value="u.id" />
                </ElSelect>
              </ElFormItem>
            </ElCol>
            <ElCol v-if="shared" :span="8">
              <ElFormItem label="预算科目" prop="subject">
                <ElSelect v-model="form.subject" class="full">
                  <ElOption v-for="s in REIMBURSE_SUBJECTS" :key="s" :label="s" :value="s" />
                </ElSelect>
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="出款单位" prop="payerUnit">
                <ElSelect v-model="form.payerUnit" filterable class="full">
                  <ElOption v-for="u in payerUnits" :key="u" :label="u" :value="u" />
                </ElSelect>
              </ElFormItem>
            </ElCol>
            <ElCol v-if="shared" :span="8">
              <ElFormItem label="报销内容" prop="content">
                <ElInput v-model="form.content" maxlength="200" />
              </ElFormItem>
            </ElCol>
            <ElCol v-else :span="8">
              <ElFormItem label="项目名称" prop="biddingId">
                <ElSelect v-model="form.biddingId" filterable class="full">
                  <ElOption v-for="p in projects" :key="p.id" :label="p.name" :value="p.id" />
                </ElSelect>
              </ElFormItem>
            </ElCol>
            <ElCol v-if="shared" :span="8">
              <ElFormItem label="是否合并发票明细">
                <ElSwitch
                  v-model="form.mergeInvoice"
                  inline-prompt
                  active-text="是"
                  inactive-text="否"
                />
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem>
                <template #label>
                  <LabelTip label="是否全部为电票" :tip="TIP_ELECTRONIC" />
                </template>
                <ElSwitch
                  v-model="form.allElectronicInvoice"
                  inline-prompt
                  active-text="是"
                  inactive-text="否"
                />
              </ElFormItem>
            </ElCol>
          </ElRow>
        </section>

        <section class="form-section">
          <h3 class="section-title">冲销明细</h3>
          <!-- 冲销属性均由费用带出不可改，与冲销明细表归为一组 -->
          <ElRow :gutter="16">
            <!-- 本单由招标文件费转来，恒为冲销 -->
            <ElCol :span="8">
              <ElFormItem label="是否冲销">
                <ElSwitch
                  :model-value="true"
                  disabled
                  inline-prompt
                  active-text="是"
                  inactive-text="否"
                />
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="冲销类型" required>
                <span class="readonly-value">{{ labels.offsetType }}</span>
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="冲销账目" required>
                <span class="readonly-value">{{ labels.offsetAccount }}</span>
              </ElFormItem>
            </ElCol>
          </ElRow>
          <ElTable :data="[fee]" border class="detail-table">
            <ElTableColumn label="冲销单据ID" align="center" min-width="160">
              <template #default>{{ fee?.code || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn label="可冲销金额" align="right" min-width="160">
              <template #default>{{ formatAmount(max) }}</template>
            </ElTableColumn>
            <ElTableColumn label="冲销金额" align="center" min-width="200">
              <template #default>
                <ElInputNumber
                  v-model="form.offsetAmount"
                  :min="0"
                  :max="max"
                  :precision="2"
                  :controls="false"
                  class="full"
                  aria-label="冲销金额"
                />
              </template>
            </ElTableColumn>
            <ElTableColumn label="冲销剩余金额" align="right" min-width="160">
              <template #default>{{
                formatAmount(max - (Number(form.offsetAmount) || 0))
              }}</template>
            </ElTableColumn>
          </ElTable>
        </section>

        <section class="form-section">
          <h3 class="section-title">收款人明细</h3>
          <ElTable :data="form.accounts" border class="detail-table">
            <ElTableColumn prop="accountName" label="收款人" align="center" min-width="140" />
            <ElTableColumn prop="bankName" label="总行" align="center" min-width="140" />
            <ElTableColumn prop="branchName" label="开户行" align="center" min-width="140" />
            <ElTableColumn prop="accountNo" label="银行账号" align="center" min-width="140" />
            <ElTableColumn prop="accountName" label="户名" align="center" min-width="140" />
            <ElTableColumn label="金额" align="right" min-width="100">
              <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
            </ElTableColumn>
            <ElTableColumn prop="payeeType" label="收款对象" align="center" min-width="100" />
          </ElTable>
        </section>

        <section class="form-section">
          <h3 class="section-title">
            报销明细
            <div class="section-actions">
              <ElButton type="primary" plain size="small" @click="notReady('选择发票')"
                >选择发票</ElButton
              >
              <ElDropdown v-if="shared" trigger="click" @command="onImportCommand">
                <ElButton size="small" :loading="importing"
                  >批量导入<ElIcon class="el-icon--right"><ArrowDown /></ElIcon
                ></ElButton>
                <template #dropdown>
                  <ElDropdownMenu>
                    <ElDropdownItem command="template">模板下载</ElDropdownItem>
                    <ElDropdownItem command="import">导入</ElDropdownItem>
                  </ElDropdownMenu>
                </template>
              </ElDropdown>
              <input
                ref="importInput"
                type="file"
                accept=".xlsx,.xls"
                hidden
                aria-label="导入公摊报销明细"
                @change="onImportFile"
              />
            </div>
          </h3>
          <!-- 提交要求含税合计 = 冲销金额，提前显示差额免得提交时才发现 -->
          <div class="summary-bar" aria-live="polite">
            <span
              >合计金额（含税）<b>{{ formatAmount(total) }}</b></span
            >
            <span
              >冲销金额<b>{{ formatAmount(offset) }}</b></span
            >
            <span v-if="gap === 0" class="summary-bar__status summary-bar__status--ok"
              >合计与冲销金额一致</span
            >
            <span v-else class="summary-bar__status summary-bar__status--warn"
              >{{ gap > 0 ? '还差' : '超出' }} {{ formatAmount(Math.abs(gap)) }} 元</span
            >
          </div>
          <ReimburseItems
            v-model="form.items"
            :type="type"
            :projects="projects"
            :default-bidding-id="fee?.biddingId ?? null"
            :dept-name-of="deptNameOf"
          />
        </section>

        <section class="form-section">
          <h3 class="section-title">其他</h3>
          <ElFormItem label="备注">
            <ElInput
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="500"
              show-word-limit
            />
          </ElFormItem>
          <ElFormItem>
            <template #label>
              <LabelTip label="附件1" tip="仅可上传智慧报销中无法识别的电子发票" />
            </template>
            <CustomerAttachmentField
              v-model="form.attachments"
              :accept="PDF_IMAGE_ACCEPT"
              tip="仅允许上传智慧报销无法识别的电子发票"
              class="attach-tip"
            />
          </ElFormItem>
          <ElFormItem label="附件2（其他）">
            <CustomerAttachmentField
              v-model="form.otherAttachments"
              tip="其他材料"
              class="attach-tip"
            />
          </ElFormItem>
        </section>
      </ElForm>
    </div>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton :loading="saving" :disabled="loading" @click="handleSave(false)">保存</ElButton>
      <ElButton type="primary" :loading="saving" :disabled="loading" @click="handleSave(true)"
        >提交</ElButton
      >
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { ArrowDown } from '@element-plus/icons-vue'
  import {
    addReimburse,
    getReimburseDraft,
    repayableOf,
    saveReimburseDraft,
    REIMBURSE_SUBJECTS,
    type BiddingFee,
    type ReimburseExpense,
    type ReimburseType
  } from '@/api/biddingFee'
  import { getBiddingList } from '@/api/bidding'
  import { getSubjectOptions } from '@/api/enterpriseCredit'
  import { getDepartmentTree, getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useUserStore } from '@/store/modules/user'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import LabelTip from './TransferLabelTip.vue'
  import ReimburseItems from './ReimburseItems.vue'
  import { emptyReimburse, itemsTotal, offsetLabels } from './reimburseForm'
  import { downloadShareTemplate, parseShareFile } from './reimburseImport'
  import { formatAmount, PDF_IMAGE_ACCEPT } from './transferForm'

  defineOptions({ name: 'ReimburseFormDrawer' })

  const props = defineProps<{ open: boolean; fee: BiddingFee; type: ReimburseType }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const DEPT_PROPS = { label: 'name', children: 'children', value: 'id' }
  const TIP_ELECTRONIC =
    '整单发票均为电子发票时，选择为“是”；整单发票中有纸质发票和其他单据类型时，选择为“否”。'

  const userStore = useUserStore()
  const shared = computed(() => props.type === '公摊报销')
  // 与还款共用可用额度：未确认 − 确认流程中
  const max = computed(() => Math.max(0, repayableOf(props.fee)))
  const labels = computed(() => offsetLabels(props.type, props.fee))

  const formRef = ref<FormInstance>()
  const blank = () =>
    emptyReimburse(
      props.type,
      props.fee,
      { id: userStore.info.id ?? null, departmentId: userStore.info.departmentId ?? null },
      max.value
    )
  const form = reactive<ReimburseExpense>(blank())
  const total = computed(() => itemsTotal(form.items))
  const offset = computed(() => Number(form.offsetAmount) || 0)
  /** 冲销金额 − 含税合计（>0 还差，<0 超出），按分取整避免浮点误差 */
  const gap = computed(() => Math.round((offset.value - total.value) * 100) / 100)

  const rules = computed<FormRules>(() => ({
    deptId: [{ required: true, message: '请选择部门', trigger: 'change' }],
    reimburserId: [{ required: true, message: '请选择报销人', trigger: 'change' }],
    payerUnit: [{ required: true, message: '请选择出款单位', trigger: 'change' }],
    biddingId: [{ required: !shared.value, message: '请选择项目名称', trigger: 'change' }],
    subject: [{ required: shared.value, message: '请选择预算科目', trigger: 'change' }],
    content: [{ required: shared.value, message: '报销内容不能为空', trigger: 'blur' }]
  }))

  const deptTree = ref<any[]>([])
  const users = ref<{ id: number; name: string }[]>([])
  const projects = ref<{ id: number; name: string }[]>([])
  const payerUnits = ref<string[]>([])

  function deptNameOf(id: number | null, tree: any[] = deptTree.value): string {
    for (const node of tree) {
      if (node.id === id) return node.name || ''
      const sub = node.children?.length ? deptNameOf(id, node.children) : ''
      if (sub) return sub
    }
    return ''
  }

  const loading = ref(false)
  async function onOpen() {
    Object.assign(form, blank())
    loading.value = true
    try {
      const [d, u, b, s, draft] = await Promise.all([
        getDepartmentTree(),
        fetchAllPages((p) => getUserList({ status: 1, ...p })),
        fetchAllPages((p) => getBiddingList(p)),
        getSubjectOptions(),
        getReimburseDraft({ feeId: props.fee.id, reimburseType: props.type })
      ])
      deptTree.value = d.data || []
      users.value = u.map((x: any) => ({ id: x.id, name: x.name || x.username }))
      projects.value = b.map((x) => ({ id: x.id, name: x.name }))
      // 出款单位取投标主体，费用原出款单位不在其中时补上，保证默认值可回显
      const units = (s.data || []).map((x) => x.name)
      if (props.fee.payerUnit && !units.includes(props.fee.payerUnit))
        units.unshift(props.fee.payerUnit)
      payerUnits.value = units
      if (draft?.data) Object.assign(form, draft.data)
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      loading.value = false
    }
  }

  // 父级选完类型时本组件以 open=true 直接挂载，ElDrawer 的 @open 不会触发，改为监听 + immediate
  watch(
    () => props.open,
    (v) => v && onOpen(),
    { immediate: true }
  )

  function notReady(name: string) {
    ElMessage.info(`「${name}」需对接发票库，暂未开放`)
  }

  // 公摊批量导入：模板下载 / 选择文件导入
  const importInput = ref<HTMLInputElement>()
  const importing = ref(false)
  async function onImportCommand(cmd: string) {
    if (cmd === 'import') {
      importInput.value?.click()
      return
    }
    try {
      await downloadShareTemplate()
    } catch (error: any) {
      ElMessage.error(error.message || '模板下载失败')
    }
  }
  /** 合法行追加到明细末尾（仅有一条空明细时直接替换）；非法行提示行号与原因 */
  async function onImportFile(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    // 清空以便同一文件改完后可再次选择
    input.value = ''
    if (!file) return
    importing.value = true
    try {
      const { items, errors } = await parseShareFile(file, deptTree.value, props.fee.biddingId)
      if (items.length) {
        const only =
          form.items.length === 1 && !Number(form.items[0].amount) && !form.items[0].occurDate
        form.items = only ? items : [...form.items, ...items]
      }
      if (errors.length)
        ElMessage.warning(
          `导入 ${items.length} 条，${errors.length} 条未导入（${errors.slice(0, 3).join('；')}）`
        )
      else if (items.length) ElMessage.success(`已导入 ${items.length} 条报销明细`)
      else ElMessage.warning('文件中没有可导入的数据')
    } catch (error: any) {
      ElMessage.error(error.message || '解析导入文件失败')
    } finally {
      importing.value = false
    }
  }

  const saving = ref(false)
  /**
   * @param submit true=提交审批（校验必填与金额），false=保存草稿
   */
  async function handleSave(submit: boolean) {
    if (submit) {
      if (!(await formRef.value?.validate().catch(() => false))) return
      if (!(offset.value > 0)) return ElMessage.warning('冲销金额须大于 0')
      if (offset.value > max.value)
        return ElMessage.warning(`冲销金额不能超过可冲销金额 ${formatAmount(max.value)} 元`)
      if (gap.value !== 0)
        return ElMessage.warning(`报销明细合计(含税) ${total.value} 须等于冲销金额 ${offset.value}`)
    }
    saving.value = true
    try {
      const expense = { ...form, reimburseType: props.type, offsetAmount: offset.value }
      if (submit) {
        await addReimburse({ feeId: props.fee.id, expense })
        ElMessage.success(`${props.type}申请已提交，待审批`)
        emit('update:open', false)
        emit('success')
      } else {
        await saveReimburseDraft({ feeId: props.fee.id, expense })
        ElMessage.success('已保存草稿')
      }
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      saving.value = false
    }
  }
</script>

<style lang="scss" scoped>
  // 与转项目成本抽屉（TransferExpenseDrawer）共用
  @use './expenseForm';

  .full {
    width: 100%;
  }
</style>
