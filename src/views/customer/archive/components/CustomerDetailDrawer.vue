<!-- 客户详情抽屉：基本信息 + 关联商机/合同/拜访/下级客户 选项卡聚合展示 -->
<template>
  <ElDrawer v-model="visible" title="客户详情" size="960px" class="customer-detail-drawer">
    <div class="detail-body" v-loading="loading">
      <!-- 基本信息 -->
      <section class="info-block">
        <div class="block-title">
          <span>基本信息</span>
          <ElTag
            v-if="customer && !editMode"
            :type="statusTagMap[customer.customerStatus]?.type || 'info'"
            size="small"
            disable-transitions
          >
            {{ statusTagMap[customer.customerStatus]?.label || '未知' }}
          </ElTag>
          <!-- 只读态显示编辑，编辑态显示保存/取消 -->
          <div class="block-actions">
            <template v-if="!editMode">
              <ElButton v-if="customer" link type="primary" @click="historyVisible = true"
                >操作日志</ElButton
              >
              <ElButton v-if="customer" link type="primary" @click="editMode = true">编辑</ElButton>
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </div>
        </div>
        <!-- 编辑态：复用统一编辑表单 -->
        <CustomerInfoEdit
          v-if="editMode && customer"
          ref="editRef"
          :edit-data="customer"
          @success="handleSaved"
        />
        <ElDescriptions v-else-if="customer" :column="2" border>
          <ElDescriptionsItem label="客户名称">{{ customer.name }}</ElDescriptionsItem>
          <ElDescriptionsItem label="信用代码">{{ customer.creditCode || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所属行业">{{ customer.industry || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户规模">{{ customer.scale || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户等级">
            <ElTag
              :type="gradeTagMap[customer.customerGrade]?.tagType || 'info'"
              size="small"
              disable-transitions
            >
              {{ gradeTagMap[customer.customerGrade]?.label || '-' }}
            </ElTag>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="客户来源">
            {{ sourceMapLocal[customer.source] || '-' }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="上级客户">{{
            customer.parentName || '无'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="负责人">{{ customer.ownerName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系人">{{
            customer.contactPerson || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系电话">{{
            customer.contactPhone || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系邮箱">{{
            customer.contactEmail || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="创建时间">{{ customer.createTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系地址" :span="2">
            {{ customer.address || '-' }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="客户备注" :span="2">{{
            customer.remark || '-'
          }}</ElDescriptionsItem>
        </ElDescriptions>
        <ElEmpty v-else description="暂无客户数据" />
      </section>
      <!-- 关联业务选项卡 -->
      <section class="tabs-block">
        <ElTabs v-model="activeTab">
          <ElTabPane :label="`关联商机 (${relations.opportunities.length})`" name="opportunity">
            <ElTable
              :data="relations.opportunities"
              border
              stripe
              size="small"
              empty-text="暂无关联商机"
              style="width: 100%"
            >
              <ElTableColumn prop="name" label="商机名称" min-width="200" show-overflow-tooltip />
              <ElTableColumn prop="stage" label="阶段" width="90" align="center">
                <template #default="{ row }">
                  <ElTag
                    :type="stageTagMap[row.stage]?.tagType || 'info'"
                    size="small"
                    disable-transitions
                  >
                    {{ stageTagMap[row.stage]?.label || '-' }}
                  </ElTag>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="budget" label="预算(万元)" min-width="110" align="right">
                <template #default="{ row }">{{ row.budget?.toLocaleString() || '-' }}</template>
              </ElTableColumn>
              <ElTableColumn prop="ownerName" label="负责人" min-width="90" />
              <ElTableColumn prop="expectedCloseDate" label="预计成交" min-width="110" />
            </ElTable>
          </ElTabPane>

          <ElTabPane :label="`拜访记录 (${relations.visits.length})`" name="visit">
            <ElTable
              :data="relations.visits"
              border
              stripe
              size="small"
              empty-text="暂无拜访记录"
              style="width: 100%"
            >
              <ElTableColumn prop="visitDate" label="拜访日期" width="110" align="center" />
              <ElTableColumn prop="applicant" label="申请人" width="90" />
              <ElTableColumn prop="keyContact" label="客户关键人" min-width="110" />
              <ElTableColumn prop="visitMethod" label="拜访方式" width="100" align="center" />
              <ElTableColumn
                prop="communication"
                label="沟通内容"
                min-width="220"
                show-overflow-tooltip
              />
            </ElTable>
          </ElTabPane>

          <ElTabPane :label="`合同 (${relations.contracts.length})`" name="contract">
            <ElTable
              :data="relations.contracts"
              border
              stripe
              size="small"
              empty-text="暂无合同"
              style="width: 100%"
            >
              <ElTableColumn prop="code" label="合同编号" min-width="140" show-overflow-tooltip />
              <ElTableColumn prop="name" label="合同名称" min-width="200" show-overflow-tooltip />
              <ElTableColumn prop="amount" label="合同金额(万元)" min-width="120" align="right">
                <template #default="{ row }">{{ row.amount?.toLocaleString() || '-' }}</template>
              </ElTableColumn>
              <ElTableColumn prop="signDate" label="签约日期" min-width="110" />
              <ElTableColumn prop="status" label="状态" width="90" align="center" />
            </ElTable>
          </ElTabPane>

          <ElTabPane label="关键人信息" name="keyPerson" lazy>
            <KeyPersonTab :customer-id="customer?.id ?? null" />
          </ElTabPane>

          <ElTabPane :label="`下级客户 (${relations.subCustomers.length})`" name="sub">
            <ElTable
              :data="relations.subCustomers"
              border
              stripe
              size="small"
              empty-text="暂无下级客户"
              style="width: 100%"
            >
              <ElTableColumn prop="name" label="客户名称" min-width="200" show-overflow-tooltip />
              <ElTableColumn prop="industry" label="所属行业" min-width="110" />
              <ElTableColumn prop="customerStatus" label="客户状态" width="90" align="center">
                <template #default="{ row }">
                  <ElTag
                    :type="statusTagMap[row.customerStatus]?.type || 'info'"
                    size="small"
                    disable-transitions
                  >
                    {{ statusTagMap[row.customerStatus]?.label || '-' }}
                  </ElTag>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="ownerName" label="负责人" min-width="100" />
            </ElTable>
          </ElTabPane>
        </ElTabs>
      </section>
    </div>

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="customer"
      :entity-id="customer?.id ?? null"
    />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getCustomerRelations,
    gradeTagMap,
    type Customer,
    type RelatedOpportunity,
    type RelatedContract,
    type RelatedVisit,
    type SubCustomer
  } from '@/api/customer'
  import { stageTagMap } from '@/api/opportunity'
  import CustomerInfoEdit from './CustomerInfoEdit.vue'
  import KeyPersonTab from './KeyPersonTab.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'CustomerDetailDrawer' })

  const props = defineProps<{ open: boolean; customerId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()
  // 操作日志抽屉开关
  const historyVisible = ref(false)

  type TagType = 'info' | 'primary' | 'success' | 'danger'

  // 客户状态标签映射
  const statusTagMap: Record<number, { label: string; type: TagType }> = {
    1: { label: '潜在', type: 'info' },
    2: { label: '意向', type: 'primary' },
    3: { label: '成交', type: 'success' },
    4: { label: '流失', type: 'danger' }
  }

  // 客户来源映射（与客户档案页保持一致）
  const sourceMapLocal: Record<number, string> = {
    1: '爬虫抓取',
    2: '自主开发',
    3: '老客户转介绍',
    4: '渠道合伙'
  }

  const visible = ref(false)
  const loading = ref(false)
  const activeTab = ref('opportunity')
  const customer = ref<Customer | null>(null)
  const relations = reactive({
    opportunities: [] as RelatedOpportunity[],
    contracts: [] as RelatedContract[],
    visits: [] as RelatedVisit[],
    subCustomers: [] as SubCustomer[]
  })

  /** 加载客户详情聚合数据（带乱序保护：仅接受最新一次请求的结果） */
  async function fetchDetail(id: number) {
    loading.value = true
    try {
      const { data } = await getCustomerRelations(id)
      // 响应到达时客户已切换则丢弃过期数据，避免覆盖当前展示
      if (id !== props.customerId) return
      customer.value = data?.customer || null
      relations.opportunities = data?.opportunities || []
      relations.contracts = data?.contracts || []
      relations.visits = data?.visits || []
      relations.subCustomers = data?.subCustomers || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户详情失败')
    } finally {
      loading.value = false
    }
  }

  // 打开状态或目标客户变化时加载数据；未打开时不空跑请求，打开中切换客户可重新加载
  watch(
    () => [props.open, props.customerId] as const,
    ([openVal, id]) => {
      visible.value = openVal
      if (openVal && id) {
        activeTab.value = 'opportunity'
        editMode.value = false
        fetchDetail(id)
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新列表 */
  function handleSaved() {
    editMode.value = false
    if (props.customerId) fetchDetail(props.customerId)
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  .detail-body {
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: 100%;
    overflow: auto;

    .block-title {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 12px;
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);

      // 编辑/保存操作按钮推到最右
      .block-actions {
        margin-left: auto;
      }
    }
  }
</style>
