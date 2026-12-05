<!-- 费用转项目成本结转表单抽屉：
     公司承担（支撑型 / 紧密型）→ 「其他支出」；客户承担（支撑型）/ 下游承担（紧密型）/ 自营型 → 「通用结算支出」，
     后者占用交付立项现金流额度（结算明细显示剩余额度，超出由服务端拦截）。
     结转不实际出款：出款清单固定「1111不需支付」；付款金额 = 结算明细金额(含税)合计，提交后进入确认流程。
     布局对齐往来付款抽屉（PaymentFormDrawer）：1600px 宽，底部「保存」存草稿（按费用 + 项目类型，
     下次打开回填）、「提交」校验必填后提交审批 -->
<template>
  <ElDrawer
    :model-value="open"
    size="1600px"
    destroy-on-close
    class="transfer-expense-drawer"
    @update:model-value="emit('update:open', $event)"
    @open="onOpen"
  >
    <template #header>
      <span class="drawer-title"
        >{{ isOther ? '其他支出' : '通用结算支出' }}（{{ projectType }}）</span
      >
    </template>

    <div v-loading="loading" class="drawer-body">
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="150px">
        <section class="form-section">
          <h3 class="section-title">基本信息</h3>
          <ElRow :gutter="16">
            <!-- 其他支出：结算类型 / 支付方式 / 付款内容 / 出款单位 / 申请部门 / 申请人 / 付款金额 / 出款日期 / 数据类型 -->
            <template v-if="isOther">
              <ElCol :span="8">
                <ElFormItem label="结算类型" required>
                  <span class="readonly-value">{{ fee?.feeType || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="支付方式"
                  ><span class="readonly-value">票据并支付</span></ElFormItem
                >
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="付款内容" prop="payContent">
                  <ElInput v-model="form.payContent" maxlength="200" placeholder="请输入付款内容" />
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="出款单位" required>
                  <span class="readonly-value">{{ fee?.payerUnit || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="申请部门" prop="applyDeptId">
                  <span class="readonly-value">{{ applyDeptName || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="申请人">
                  <span class="readonly-value">{{ applicantName || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="付款金额" required>
                  <span class="amount-value">{{ formatAmount(payAmount) }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="出款日期" prop="payDate">
                  <ElDatePicker v-model="form.payDate" v-bind="dateProps" />
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="数据类型" required>
                  <span class="readonly-value">投标费用</span>
                </ElFormItem>
              </ElCol>
            </template>
            <!-- 通用结算支出：出款单位 / 申请部门 / 结算类型 / 支付方式 / 付款方式 / 出款期限 / 承诺提供发票时间 -->
            <template v-else>
              <ElCol :span="8">
                <ElFormItem label="出款单位" required>
                  <span class="readonly-value">{{ fee?.payerUnit || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="申请部门" prop="applyDeptId">
                  <span class="readonly-value">{{ applyDeptName || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="结算类型" required>
                  <span class="readonly-value">其他费用</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="支付方式" required>
                  <span class="readonly-value">收票、付款</span>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="付款方式" prop="payMethod">
                  <ElSelect v-model="form.payMethod" class="full-width">
                    <ElOption v-for="m in TRANSFER_PAY_METHODS" :key="m" :label="m" :value="m" />
                  </ElSelect>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="出款期限" prop="payDate">
                  <ElDatePicker v-model="form.payDate" v-bind="dateProps" />
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="承诺提供发票时间">
                  <ElDatePicker v-model="form.promisedInvoiceDate" v-bind="dateProps" />
                </ElFormItem>
              </ElCol>
            </template>
            <ElCol :span="8">
              <ElFormItem label="行业线" required>
                <span class="readonly-value">{{ fee?.industryLine || '-' }}</span>
              </ElFormItem>
            </ElCol>
            <template v-if="!isOther">
              <ElCol :span="8">
                <ElFormItem label="发起人">
                  <span class="readonly-value">{{ applicantName || '-' }}</span>
                </ElFormItem>
              </ElCol>
              <!-- 招标费用转成本恒为「是」、不跨核算主体，均不可改 -->
              <ElCol :span="8">
                <ElFormItem label="是否招标费用">
                  <ElRadioGroup :model-value="true" disabled>
                    <ElRadio :value="true">是</ElRadio>
                    <ElRadio :value="false">否</ElRadio>
                  </ElRadioGroup>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="是否跨核算主体出款">
                  <ElRadioGroup :model-value="false" disabled>
                    <ElRadio :value="true">是</ElRadio>
                    <ElRadio :value="false">否</ElRadio>
                  </ElRadioGroup>
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem label="是否共管账户">
                  <ElRadioGroup v-model="form.isCoManagedAccount">
                    <ElRadio :value="true">是</ElRadio>
                    <ElRadio :value="false">否</ElRadio>
                  </ElRadioGroup>
                </ElFormItem>
              </ElCol>
              <ElCol v-if="isCustomerBorne" :span="8">
                <ElFormItem label="是否延迟支付">
                  <ElSwitch
                    v-model="form.isDelayPay"
                    inline-prompt
                    active-text="是"
                    inactive-text="否"
                  />
                </ElFormItem>
              </ElCol>
            </template>
            <ElCol :span="8">
              <ElFormItem>
                <template #label>
                  <LabelTip
                    label="是否全部为电票"
                    tip="整单发票均为电子发票时，选择为“是”；整单发票中有纸质发票和其他单据类型时，选择为“否”。"
                  />
                </template>
                <ElSwitch
                  v-model="form.allElectronicInvoice"
                  inline-prompt
                  active-text="是"
                  inactive-text="否"
                />
              </ElFormItem>
            </ElCol>
            <template v-if="!isOther">
              <ElCol v-if="isCustomerBorne" :span="8">
                <ElFormItem>
                  <template #label>
                    <LabelTip
                      label="是否其他出款"
                      tip="非HRD人员收款勾选“是其他出款”，填写支付信息"
                    />
                  </template>
                  <ElSwitch
                    v-model="form.isOtherPayout"
                    inline-prompt
                    active-text="是"
                    inactive-text="否"
                  />
                </ElFormItem>
              </ElCol>
              <ElCol :span="24">
                <ElFormItem label="支出合同">
                  <ElSelect
                    v-model="form.contractIds"
                    multiple
                    filterable
                    clearable
                    placeholder="添加合同（按合同编号 / 名称搜索）"
                    class="contract-select"
                  >
                    <ElOption
                      v-for="c in contracts"
                      :key="c.id"
                      :label="`${c.code} ${c.name}`"
                      :value="c.id"
                    />
                  </ElSelect>
                </ElFormItem>
              </ElCol>
            </template>
          </ElRow>
        </section>

        <section class="form-section">
          <h3 class="section-title">
            {{ isOther ? '账号清单' : '出款清单' }}
            <span v-if="!isOther" class="section-sub"
              >(总计: {{ formatAmount(accountTotal) }})</span
            >
          </h3>
          <ElTable :data="form.accounts" border class="detail-table">
            <ElTableColumn prop="accountName" label="帐户" align="center" min-width="160" />
            <ElTableColumn prop="bankName" label="总行" align="center" min-width="160" />
            <ElTableColumn prop="branchName" label="开户行" align="center" min-width="160" />
            <ElTableColumn prop="accountNo" label="银行账号" align="center" min-width="160" />
            <ElTableColumn label="金额" align="right" min-width="160">
              <template #default="{ row }">
                <span v-if="isOther">{{ formatAmount(row.amount) }}</span>
                <ElInputNumber
                  v-else
                  v-model="row.amount"
                  :min="0"
                  :precision="2"
                  :controls="false"
                  placeholder="金额"
                  class="full-width"
                  aria-label="出款金额"
                />
              </template>
            </ElTableColumn>
            <ElTableColumn label="收款对象" align="center" min-width="140">
              <template #default="{ row }">
                <span v-if="isOther">{{ row.payeeType }}</span>
                <ElSelect v-else v-model="row.payeeType" clearable aria-label="收款对象">
                  <ElOption v-for="p in TRANSFER_PAYEE_OPTIONS" :key="p" :label="p" :value="p" />
                </ElSelect>
              </template>
            </ElTableColumn>
          </ElTable>
        </section>

        <section class="form-section">
          <h3 class="section-title">
            结算明细
            <div class="section-actions">
              <ElButton type="primary" plain size="small" @click="notReady('选择发票')"
                >选择发票</ElButton
              >
              <ElDropdown v-if="!isOther" trigger="click" @command="onImportCommand">
                <ElButton size="small" :loading="importing"
                  >结算明细导入<ElIcon class="el-icon--right"><ArrowDown /></ElIcon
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
                aria-label="导入结算明细"
                @change="onImportFile"
              />
            </div>
          </h3>
          <!-- 明细金额(含税)合计即本次结转金额，超出可结转额度时提前提示 -->
          <div class="summary-bar" aria-live="polite">
            <template v-if="isOther">
              <span
                >结转金额(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
              >
            </template>
            <template v-else>
              <span
                >收票(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
              >
              <span
                >付款(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
              >
            </template>
            <span
              class="summary-bar__status"
              :class="payAmount > max ? 'summary-bar__status--warn' : ''"
              >{{
                payAmount > max
                  ? `超出可结转 ${formatAmount(payAmount - max)} 元`
                  : `本次可结转 ${formatAmount(max)} 元`
              }}</span
            >
          </div>
          <TransferSettleItems
            v-model="form.items"
            :kind="kind"
            :category="category"
            :projects="projects"
            :show-ratio="projectType === '自营型项目'"
          />
        </section>

        <section class="form-section">
          <h3 class="section-title">{{ isOther ? '其他信息' : '其他' }}</h3>
          <ElFormItem label="备注">
            <ElInput
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="500"
              show-word-limit
              placeholder="请输入备注"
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
          <ElFormItem label="附件2(其他)">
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
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addTransfer,
    getTransferDraft,
    getTransferProjects,
    repayableOf,
    saveTransferDraft,
    TRANSFER_DELIVERY_CATEGORY,
    TRANSFER_FORM_KIND,
    type BiddingFee,
    type TransferExpense,
    type TransferProjectOption
  } from '@/api/biddingFee'
  import { getContractList } from '@/api/contract'
  import { getDepartmentTree } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useUserStore } from '@/store/modules/user'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import LabelTip from './TransferLabelTip.vue'
  import TransferSettleItems from './TransferSettleItems.vue'
  import { downloadSettleTemplate, parseSettleFile } from './transferImport'
  import { ArrowDown } from '@element-plus/icons-vue'
  import {
    emptyExpense,
    formatAmount,
    noPayAccount,
    PDF_IMAGE_ACCEPT,
    TRANSFER_PAY_METHODS,
    TRANSFER_PAYEE_OPTIONS
  } from './transferForm'

  defineOptions({ name: 'TransferExpenseDrawer' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null; projectType: string }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const kind = computed(() => TRANSFER_FORM_KIND[props.projectType] || 'other')
  const isOther = computed(() => kind.value === 'other')
  const isCustomerBorne = computed(() => props.projectType === '支撑型项目（客户承担）')
  const category = computed(() => TRANSFER_DELIVERY_CATEGORY[props.projectType] || '')

  const formRef = ref<FormInstance>()
  const form = reactive<TransferExpense>(emptyExpense('other'))

  const userStore = useUserStore()
  const applicantName = computed(
    () => userStore.info.nickName || userStore.info.name || userStore.info.username || ''
  )

  // 与还款共用可用额度：未确认 − 确认流程中
  const max = computed(() => (props.fee ? Math.max(0, repayableOf(props.fee)) : 0))
  /** 付款金额 = 结算明细金额(含税)合计 */
  const payAmount = computed(
    () => Math.round(form.items.reduce((s, it) => s + (Number(it.amount) || 0), 0) * 100) / 100
  )
  const accountTotal = computed(() =>
    form.accounts.reduce((s, a) => s + (Number(a.amount) || 0), 0)
  )

  const projects = ref<TransferProjectOption[]>([])
  const contracts = ref<{ id: number; code: string; name: string }[]>([])
  // 申请部门按申请人（当前登录人）所在部门自动带出，不可改；名称按部门档案实时反查
  const deptTree = ref<any[]>([])
  function findDeptName(tree: any[], id: number | null): string {
    for (const node of tree) {
      if (node.id === id) return node.name || ''
      const sub = node.children?.length ? findDeptName(node.children, id) : ''
      if (sub) return sub
    }
    return ''
  }
  const applyDeptName = computed(
    () => findDeptName(deptTree.value, form.applyDeptId) || userStore.info.department?.name || ''
  )
  const dateProps = {
    type: 'date' as const,
    valueFormat: 'YYYY-MM-DD',
    placeholder: '请选择日期',
    class: 'full-width'
  }

  const rules = computed<FormRules>(() => ({
    payContent: [{ required: isOther.value, message: '付款内容不能为空', trigger: 'blur' }],
    applyDeptId: [
      { required: true, message: '申请人未归属部门，请先在组织架构中设置', trigger: 'change' }
    ],
    payDate: [
      {
        required: true,
        message: isOther.value ? '出款日期不能为空' : '出款期限不能为空',
        trigger: 'change'
      }
    ],
    payMethod: [{ required: !isOther.value, message: '付款方式不能为空', trigger: 'change' }]
  }))

  const loading = ref(false)
  async function onOpen() {
    Object.assign(form, emptyExpense(kind.value))
    loading.value = true
    try {
      const [d, p, c, draft] = await Promise.all([
        getDepartmentTree(),
        getTransferProjects({ deliveryCategory: category.value }),
        isOther.value
          ? Promise.resolve(null)
          : fetchAllPages((pg) => getContractList({ excludeDead: true, ...pg })),
        props.fee
          ? getTransferDraft({ feeId: props.fee.id, projectType: props.projectType })
          : Promise.resolve(null)
      ])
      deptTree.value = d.data || []
      projects.value = p.data || []
      contracts.value = c || []
      if (draft?.data) Object.assign(form, draft.data)
      // 账户信息固定「1111不需支付」不可调整：草稿只沿用金额/收款对象，四个账户字段始终取固定值
      const fixed = noPayAccount(kind.value)
      const saved = form.accounts[0]
      form.accounts = [
        isOther.value
          ? fixed
          : { ...fixed, amount: saved?.amount ?? 0, payeeType: saved?.payeeType ?? '' }
      ]
      // 草稿里的部门也以申请人当前部门为准（人员调岗后不沿用旧部门）
      form.applyDeptId = userStore.info.departmentId ?? null
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      loading.value = false
    }
  }

  function notReady(name: string) {
    ElMessage.info(`「${name}」需对接发票库，暂未开放`)
  }

  // 结算明细导入：模板下载 / 选择文件导入
  const importInput = ref<HTMLInputElement>()
  const importing = ref(false)
  async function onImportCommand(cmd: string) {
    if (cmd === 'import') {
      importInput.value?.click()
      return
    }
    try {
      await downloadSettleTemplate()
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
      const { items, errors } = await parseSettleFile(file, projects.value)
      if (items.length) {
        const blank =
          form.items.length === 1 && !form.items[0].projectId && !Number(form.items[0].amount)
        form.items = blank ? items : [...form.items, ...items]
      }
      if (errors.length) {
        ElMessage.warning(
          `导入 ${items.length} 条，${errors.length} 条未导入（${errors.slice(0, 3).join('；')}）`
        )
      } else if (items.length) {
        ElMessage.success(`已导入 ${items.length} 条结算明细`)
      } else {
        ElMessage.warning('文件中没有可导入的数据')
      }
    } catch (error: any) {
      ElMessage.error(error.message || '解析导入文件失败')
    } finally {
      importing.value = false
    }
  }

  const saving = ref(false)
  /**
   * @param submit true=提交审批（校验必填与额度），false=保存草稿
   */
  async function handleSave(submit: boolean) {
    if (!props.fee) return
    if (submit) {
      if (!(await formRef.value?.validate().catch(() => false))) return
      if (!(payAmount.value > 0)) return ElMessage.warning('结算明细金额合计须大于 0')
      if (payAmount.value > max.value) {
        return ElMessage.warning(`结算金额合计不能超过本次可结转 ${formatAmount(max.value)} 元`)
      }
    }
    saving.value = true
    try {
      const expense = { ...form, kind: kind.value }
      if (submit) {
        await addTransfer({
          feeId: props.fee.id,
          projectType: props.projectType,
          amount: payAmount.value,
          expense
        })
        ElMessage.success('转项目成本申请已提交，待审批')
        emit('update:open', false)
        emit('success')
      } else {
        await saveTransferDraft({ feeId: props.fee.id, projectType: props.projectType, expense })
        ElMessage.success('已保存草稿')
      }
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      saving.value = false
    }
  }
</script>

<style lang="scss" scoped>
  // 与报销申请抽屉（ReimburseFormDrawer）共用
  @use './expenseForm';

  .contract-select {
    width: 100%;
  }
</style>
