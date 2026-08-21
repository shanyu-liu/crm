<!-- 合同详情抽屉：基本信息 + 回款情况 + 发票记录（分标签页展示） -->
<template>
  <ElDrawer v-model="visible" title="合同详情" size="960px">
    <div v-loading="loading" class="detail-wrap">
      <!-- 信息区：限高内部滚动，避免把底部 Tab 顶下去导致难以操作 -->
      <div class="info-scroll">
        <!-- 基本信息：顶部独立信息块 -->
        <DetailSection title="基本信息">
          <template #tag>
            <ElTag
              v-if="detail && !editMode"
              :type="statusTagMap[detail.status]"
              size="small"
              disable-transitions
              >{{ detail.status }}</ElTag
            >
          </template>
          <!-- 只读态显示编辑，编辑态显示保存/取消 -->
          <template #actions>
            <template v-if="!editMode">
              <AuditLogButton entity-type="contract" :entity-id="props.contractId" />
              <!-- 无合同报备起拟且未签订：提供登记正式合同签订入口 -->
              <ElButton
                v-if="canRegisterSign"
                link
                type="primary"
                @click="signVisible = true"
                >登记正式合同签订</ElButton
              >
              <ElButton v-if="detail" link type="primary" @click="editMode = true">编辑</ElButton>
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <ContractInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            @success="handleBasicSaved"
          />
          <DynamicDetail
            v-else-if="detail"
            menu="contract"
            sub-page="contract_detail"
            sub-module="basic_info"
            :entity="detail || {}"
            :column="2"
          >
            <!-- 派生/格式化/不规则渲染字段(顺序由编排决定，插槽仅提供渲染) -->
            <template #detail:contractType="{ entity }">{{
              contractTypeText(entity.contractType)
            }}</template>
            <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
            <template #detail:signSubjectId="{ entity }">{{ entity.signSubjectName || '-' }}</template>
            <template #detail:biddingId="{ entity }">{{ entity.biddingName || '-' }}</template>
            <template #detail:grossProfitRate>{{ grossProfitRate }}</template>
            <template #detail:legalReview="{ entity }">{{ entity.legalReview ? '是' : '否' }}</template>
            <!-- 合同周期(种子单字段 dateRange)：只读态展开签订/生效/到期三个日期 -->
            <template #detail:dateRange="{ entity }">
              签订 {{ entity.signDate || '-' }} ｜ 生效 {{ entity.effectiveDate || '-' }} ｜ 到期
              {{ entity.expiryDate || '-' }}
            </template>
            <!-- 尾部固定：系统/流程字段(合同编号/起拟方式/签订状态/标的/负责人/时间)，不参与编排 -->
            <template #append>
              <ElDescriptionsItem label="合同ID">{{ detail?.id }}</ElDescriptionsItem>
              <ElDescriptionsItem label="合同编号">{{ detail?.code }}</ElDescriptionsItem>
              <ElDescriptionsItem label="起拟方式">
                <ElTag
                  :type="draftModeTagMap[detail?.draftMode || '']"
                  size="small"
                  disable-transitions
                  >{{ DRAFT_MODE_MAP[detail?.draftMode || ''] || '-' }}</ElTag
                >
              </ElDescriptionsItem>
              <ElDescriptionsItem label="签订状态">
                <ElTag
                  :type="detail?.signStatus === '已签订' ? 'success' : 'warning'"
                  size="small"
                  disable-transitions
                  >{{ detail?.signStatus || '-' }}</ElTag
                >
              </ElDescriptionsItem>
              <ElDescriptionsItem label="负责人">{{ detail?.ownerName }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{ detail?.createTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{{ detail?.updateTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="合同标的" :span="2">{{
                detail?.subject || '-'
              }}</ElDescriptionsItem>
            </template>
          </DynamicDetail>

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
        </DetailSection>
      </div>

      <!-- 关联业务选项卡：回款情况 / 发票记录 / 续签顺延，固定常驻在信息区下方 -->
      <ElTabs v-model="activeTab" class="detail-tabs">
        <!-- 回款情况：展示已回款明细及累计回款金额 -->
        <ElTabPane :label="`回款情况 (${receivedPayments.length})`" name="payment">
          <!-- 回款汇总：累计回款金额，紧凑统计卡，紧贴下方明细表 -->
          <div class="receipt-summary">
            <span class="receipt-summary__label">累计回款金额</span>
            <span class="receipt-summary__value"
              >{{ receivedTotal.toFixed(2) }} <em>万元</em></span
            >
          </div>
          <!-- 配置驱动：列由「合同详情/回款情况列」编排；均纯文本，备注空值引擎'-' -->
          <DynamicTable
            menu="contract"
            sub-page="contract_detail"
            sub-module="payment_column"
            :data="receivedPayments as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            empty-text="暂无回款记录"
          />
        </ElTabPane>

        <!-- 发票记录 -->
        <ElTabPane :label="`发票记录 (${invoices.length})`" name="invoice">
          <!-- 配置驱动：列由「合同详情/发票记录列」编排；税率百分比、状态无色标签走插槽 -->
          <DynamicTable
            menu="contract"
            sub-page="contract_detail"
            sub-module="invoice_column"
            :data="invoices as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            empty-text="暂无发票记录"
          >
            <!-- 税率：小数转百分比整数 -->
            <template #col:taxRate="{ row }">{{ (row.taxRate * 100).toFixed(0) }}%</template>
            <!-- 状态：无色默认标签（原表未配色） -->
            <template #col:status="{ row }">
              <ElTag size="small" disable-transitions>{{ row.status }}</ElTag>
            </template>
          </DynamicTable>
        </ElTabPane>

        <!-- 续签/顺延：本合同的延期记录与发起入口 -->
        <ElTabPane :label="`续签/顺延 (${renewals.length})`" name="renewal">
          <div class="tab-header">
            <ElButton link type="primary" @click="renewVisible = true">发起续签</ElButton>
            <ElButton link type="primary" @click="extendVisible = true">发起顺延</ElButton>
          </div>
          <!-- 配置驱动：列由「合同详情/续签顺延列」编排；延期方式/状态条件色标签走插槽，续签名空值引擎'-' -->
          <DynamicTable
            menu="contract"
            sub-page="contract_detail"
            sub-module="renewal_column"
            :data="renewals as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            empty-text="暂无续签/顺延记录"
          >
            <!-- 延期方式：续签 primary / 顺延 warning -->
            <template #col:renewType="{ row }">
              <ElTag
                :type="row.renewType === '续签' ? 'primary' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ row.renewType }}
              </ElTag>
            </template>
            <!-- 状态：按 renewalStatusTag 映射色 -->
            <template #col:status="{ row }">
              <ElTag :type="renewalStatusTag(row.status)" size="small" disable-transitions>
                {{ row.status }}
              </ElTag>
            </template>
          </DynamicTable>
        </ElTabPane>

        <!-- 审批流程：独立展示本合同的审批流，为后续接入审批流系统预留 -->
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <ApprovalFlow
            entity-type="contract"
            :entity-id="detail?.id ?? null"
            @count-change="approvalCount = $event"
          />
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
    <!-- 登记正式合同签订弹窗（仅无合同报备起拟且未签订时可用） -->
    <SignRegisterDialog
      v-if="detail"
      v-model:open="signVisible"
      :contract-id="detail.id"
      :contract-name="detail.name"
      @success="onSignRegistered"
    />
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
  import SignRegisterDialog from './SignRegisterDialog.vue'
  import { DRAFT_MODE_MAP, draftModeTagMap, statusTagMap } from '../constants'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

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
  // 基本信息已抽为顶部独立块，Tab 池仅剩回款/发票/续签，默认选中第一项
  const activeTab = ref('payment')
  const detail = ref<Contract | null>(null)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof ContractInfoEdit>>()
  const payments = ref<Payment[]>([])
  const invoices = ref<Invoice[]>([])
  const renewals = ref<RenewalRecord[]>([])
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」Tab 标题括号数字
  const approvalCount = ref(0)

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
  // 登记正式合同签订弹窗：仅无合同报备起拟且尚未签订的合同可登记
  const signVisible = ref(false)
  const canRegisterSign = computed(
    () => !!detail.value && detail.value.draftMode === 'blank' && detail.value.signStatus !== '已签订'
  )
  // 登记签订成功：重新加载详情并通知列表刷新
  function onSignRegistered() {
    loadDetail()
    emit('refresh')
  }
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

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.contractId) {
        activeTab.value = 'payment'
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
    gap: 20px;

    // 信息区：限定最大高度 + 内部滚动，信息再长也不会把下方 Tab 顶出可视区
    .info-scroll {
      flex-shrink: 0;
      max-height: 42%;
      overflow-y: auto;
      padding-right: 4px; // 预留滚动条空间，避免内容被遮挡
    }

    // Tab 区：占据剩余高度，超出时在面板内部滚动，Tab 栏始终固定可见
    .detail-tabs {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;

      :deep(.el-tabs__content) {
        flex: 1;
        overflow-y: auto;
      }
    }

    .tab-header {
      margin-bottom: 12px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    // 回款汇总：左对齐紧凑卡，小号灰标签在上、大号金额在下，紧贴下方明细表（无缝衔接）
    .receipt-summary {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 14px 16px;
      background: var(--el-fill-color-light);
      border: 1px solid var(--el-border-color-lighter);
      border-bottom: 0; // 去掉底边与明细表表头拼接
      border-radius: 8px 8px 0 0;

      &__label {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      &__value {
        font-size: 24px;
        font-weight: 700;
        line-height: 1.1;
        color: var(--el-text-color-primary);

        // 「万元」单位弱化：小号常规字重
        em {
          margin-left: 4px;
          font-size: 13px;
          font-weight: 400;
          font-style: normal;
          color: var(--el-text-color-secondary);
        }
      }
    }
  }
</style>
