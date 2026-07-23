<!-- 合同详情抽屉：基本信息 + 回款情况 + 发票记录（分标签页展示） -->
<template>
  <ElDrawer v-model="visible" title="合同详情" size="960px">
    <div v-loading="loading" class="detail-wrap">
      <ElTabs v-model="activeTab">
        <!-- 基本信息 -->
        <ElTabPane label="基本信息" name="basic">
          <div class="tab-header basic-header">
            <!-- 只读态显示编辑，编辑态显示保存/取消 -->
            <template v-if="!editMode">
              <ElButton v-if="detail" type="primary" size="small" @click="editMode = true"
                >编辑</ElButton
              >
            </template>
            <template v-else>
              <ElButton size="small" @click="editMode = false">取消</ElButton>
              <ElButton
                type="primary"
                size="small"
                :loading="editRef?.submitting"
                @click="handleSave"
                >保存</ElButton
              >
            </template>
          </div>
          <!-- 编辑态：复用统一编辑表单 -->
          <ContractInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            @success="handleBasicSaved"
          />
          <ElDescriptions v-else-if="detail" :column="2" border>
            <ElDescriptionsItem label="合同编号">{{ detail.code }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同名称">{{ detail.name }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同类型">{{
              contractTypeText(detail.contractType)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同新续">{{ detail.renewFlag || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="客户名称">{{ detail.customerName }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同状态">
              <ElTag :type="statusTagMap[detail.status]" size="small" disable-transitions>{{
                detail.status
              }}</ElTag>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="合同金额(万元)">{{ detail.amount ?? '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="预估毛利(万元)">{{
              detail.grossProfit != null ? detail.grossProfit : '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="预估毛利率">{{ grossProfitRate }}</ElDescriptionsItem>
            <ElDescriptionsItem label="续签方式">{{ detail.renewMode || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="签订日期">{{ detail.signDate }}</ElDescriptionsItem>
            <ElDescriptionsItem label="生效日期">{{ detail.effectiveDate }}</ElDescriptionsItem>
            <ElDescriptionsItem label="到期日期">{{ detail.expiryDate }}</ElDescriptionsItem>
            <ElDescriptionsItem label="交付业务类别">{{
              detail.deliveryCategory || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="是否法务审核">{{
              detail.legalReview ? '是' : '否'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="是否原件归档">{{
              detail.archiveOriginal || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="负责人">{{ detail.ownerName }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同标的" :span="2">{{
              detail.subject || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="技术标准服务要求" :span="2">{{
              detail.terms || '-'
            }}</ElDescriptionsItem>
          </ElDescriptions>

          <!-- 交付信息明细：按交付业务类别对应字段清单渲染（仅只读态展示） -->
          <template v-if="!editMode && detail && deliveryFields.length">
            <ElDivider content-position="left">交付信息</ElDivider>
            <ElDescriptions :column="2" border>
              <ElDescriptionsItem
                v-for="f in deliveryFields"
                :key="f.prop"
                :label="f.label"
                :span="f.type === 'textarea' ? 2 : 1"
              >
                {{ deliveryValue(f.prop) }}
              </ElDescriptionsItem>
            </ElDescriptions>
          </template>
        </ElTabPane>

        <!-- 回款情况：展示已回款明细及累计回款金额 -->
        <ElTabPane label="回款情况" name="payment">
          <!-- 回款汇总：累计回款金额 -->
          <ElDescriptions :column="1" border size="small" class="receipt-summary">
            <ElDescriptionsItem label="累计回款金额"
              >{{ receivedTotal.toFixed(2) }} 万元</ElDescriptionsItem
            >
          </ElDescriptions>
          <ElTable :data="receivedPayments" border size="small" empty-text="暂无回款记录">
            <ElTableColumn prop="actualAmount" label="回款金额(万元)" width="140" align="right" />
            <ElTableColumn prop="actualDate" label="回款日期" width="140" align="center" />
            <ElTableColumn prop="remark" label="备注" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.remark || '-' }}</template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>

        <!-- 发票记录 -->
        <ElTabPane label="发票记录" name="invoice">
          <div class="tab-header">
            <ElButton type="primary" size="small" @click="recordDialogsRef?.openInvoice()"
              >新增发票记录</ElButton
            >
          </div>
          <ElTable :data="invoices" border size="small" empty-text="暂无发票记录">
            <ElTableColumn prop="invoiceNo" label="发票号码" width="150" />
            <ElTableColumn prop="amount" label="开票金额(万元)" width="130" align="right" />
            <ElTableColumn prop="invoiceDate" label="开票日期" width="120" align="center" />
            <ElTableColumn prop="taxRate" label="税率" width="80" align="center">
              <template #default="{ row }">{{ (row.taxRate * 100).toFixed(0) }}%</template>
            </ElTableColumn>
            <ElTableColumn prop="status" label="状态" width="100" align="center">
              <template #default="{ row }">
                <ElTag size="small" disable-transitions>{{ row.status }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="remark" label="备注" min-width="140" show-overflow-tooltip />
          </ElTable>
        </ElTabPane>

        <!-- 续签/顺延：本合同的延期记录与发起入口 -->
        <ElTabPane label="续签/顺延" name="renewal">
          <div class="tab-header">
            <ElButton type="primary" size="small" @click="renewVisible = true">发起续签</ElButton>
            <ElButton size="small" @click="extendVisible = true">发起顺延</ElButton>
          </div>
          <ElTable :data="renewals" border size="small" empty-text="暂无续签/顺延记录">
            <ElTableColumn prop="renewType" label="延期方式" width="100" align="center">
              <template #default="{ row }">
                <ElTag
                  :type="row.renewType === '续签' ? 'primary' : 'warning'"
                  size="small"
                  disable-transitions
                >
                  {{ row.renewType }}
                </ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn
              prop="newName"
              label="续签合同名称"
              min-width="180"
              show-overflow-tooltip
            >
              <template #default="{ row }">{{ row.newName || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn prop="newExpiryDate" label="新到期日期" width="120" align="center" />
            <ElTableColumn prop="status" label="状态" width="100" align="center">
              <template #default="{ row }">
                <ElTag :type="renewalStatusTag(row.status)" size="small" disable-transitions>{{
                  row.status
                }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="applicant" label="申请人" width="100" />
            <ElTableColumn prop="applyTime" label="申请时间" width="160" align="center" />
          </ElTable>
        </ElTabPane>
      </ElTabs>
    </div>

    <!-- 续签/顺延弹窗（预置当前合同信息） -->
    <RenewDialog
      v-if="detail"
      v-model:open="renewVisible"
      :contract-id="detail.id"
      :contract-code="detail.code"
      :contract-name="detail.name"
      @success="onRenewalSuccess"
    />
    <ExtendDialog
      v-if="detail"
      v-model:open="extendVisible"
      :contract-id="detail.id"
      :contract-code="detail.code"
      :contract-name="detail.name"
      @success="onRenewalSuccess"
    />

    <!-- 发票记录 录入弹窗 -->
    <ContractRecordDialogs ref="recordDialogsRef" :contract-id="contractId" @refresh="loadDetail" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getContractDetail,
    getPaymentList,
    getInvoiceList,
    type Contract,
    type Payment,
    type Invoice
  } from '@/api/contract'
  import { getRenewalList, type RenewalRecord } from '@/api/contractFlow'
  import {
    getDeliverySchema,
    type FieldSchema
  } from '@/views/contract/draft/components/deliveryInfoSchema'
  import RenewDialog from './RenewDialog.vue'
  import ExtendDialog from './ExtendDialog.vue'
  import ContractInfoEdit from './ContractInfoEdit.vue'
  import ContractRecordDialogs from './ContractRecordDialogs.vue'

  defineOptions({ name: 'ContractDetail' })

  // 合同类型枚举（与合同起拟页一致）
  const CONTRACT_TYPES: Record<number, string> = {
    1: '框架合同',
    2: '商务合同',
    3: '战略合同',
    4: '常规合同',
    5: '子合同',
    6: '备忘录',
    7: '终止合同'
  }
  function contractTypeText(type: number): string {
    return CONTRACT_TYPES[type] || '-'
  }

  const props = defineProps<{ open: boolean; contractId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const visible = ref(false)
  const loading = ref(false)
  const activeTab = ref('basic')
  const detail = ref<Contract | null>(null)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof ContractInfoEdit>>()
  const recordDialogsRef = ref<InstanceType<typeof ContractRecordDialogs>>()
  const payments = ref<Payment[]>([])
  const invoices = ref<Invoice[]>([])
  const renewals = ref<RenewalRecord[]>([])

  // 已回款明细：仅展示确认到账的记录（有实际金额且已收款）
  const receivedPayments = computed(() =>
    payments.value.filter((p) => p.status === '已收款' && p.actualAmount != null)
  )
  // 累计回款金额（万元）
  const receivedTotal = computed(() =>
    receivedPayments.value.reduce((sum, p) => sum + (p.actualAmount ?? 0), 0)
  )

  // 预估毛利率：毛利/金额
  const grossProfitRate = computed(() => {
    const d = detail.value
    if (!d || !d.amount || d.grossProfit == null) return '-'
    return `${((d.grossProfit / d.amount) * 100).toFixed(2)}%`
  })

  // 交付信息字段清单（按交付业务类别取对应 schema，仅展示有值项）
  const deliveryFields = computed<FieldSchema[]>(() => {
    const d = detail.value
    if (!d?.deliveryCategory || !d.deliveryInfo) return []
    const info = d.deliveryInfo
    return getDeliverySchema(d.deliveryCategory).filter((f) => {
      const v = info[f.prop]
      return v !== undefined && v !== null && v !== ''
    })
  })
  function deliveryValue(prop: string): string {
    const v = detail.value?.deliveryInfo?.[prop]
    return v === undefined || v === null || v === '' ? '-' : String(v)
  }

  // 续签/顺延弹窗
  const renewVisible = ref(false)
  const extendVisible = ref(false)
  function renewalStatusTag(status: string): 'warning' | 'success' | 'danger' {
    if (status === '审批通过') return 'success'
    if (status === '已驳回') return 'danger'
    return 'warning'
  }
  function onRenewalSuccess() {
    loadRenewals()
    emit('refresh')
  }
  async function loadRenewals() {
    if (!props.contractId) return
    try {
      const { data } = await getRenewalList({
        contractId: props.contractId,
        page: 1,
        pageSize: 100
      })
      renewals.value = data?.list || []
    } catch {
      renewals.value = []
    }
  }

  const statusTagMap: Record<string, 'info' | 'warning' | 'success' | 'danger'> = {
    草稿: 'info',
    审批中: 'warning',
    已生效: 'success',
    已到期: 'info',
    已终止: 'danger'
  }
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.contractId) {
        activeTab.value = 'basic'
        editMode.value = false
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击保存：触发基本信息子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleBasicSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }

  async function loadDetail() {
    if (!props.contractId) return
    loading.value = true
    try {
      const [detailRes, paymentRes, invoiceRes, renewalRes] = await Promise.all([
        getContractDetail(props.contractId),
        getPaymentList(props.contractId),
        getInvoiceList(props.contractId),
        getRenewalList({ contractId: props.contractId, page: 1, pageSize: 100 })
      ])
      detail.value = detailRes.data
      payments.value = paymentRes.data || []
      invoices.value = invoiceRes.data || []
      renewals.value = renewalRes.data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同详情失败')
    } finally {
      loading.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .detail-wrap {
    height: 100%;
    display: flex;
    flex-direction: column;

    .tab-header {
      margin-bottom: 12px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    // 回款汇总与明细表之间留出间距
    .receipt-summary {
      margin-bottom: 12px;
    }
  }
</style>
