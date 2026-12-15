<!-- 甲方经营单元业务量详情：基本信息 + 业务量指标 + 合同明细 + 交付项目。
     有下级单元时可切「仅本级 / 含下级」；叶子节点两种口径等价故不显示切换。
     嵌在客户详情抽屉内，按既有约定保留弹窗形态不叠抽屉。 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="props.open"
    :title="detail?.unit ? `经营单元 · ${detail.unit.name}` : '经营单元详情'"
    size="1600px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
    @closed="handleClosed"
  >
    <div v-loading="loading" class="unit-detail">
      <!-- 基本信息：配置驱动，读 business_unit_form 编排配置，与录入表单同源 -->
      <DetailSection title="基本信息">
        <template #actions>
          <AuditLogButton
            v-if="detail?.unit"
            entity-type="customerBusinessUnit"
            :entity-id="detail.unit.id"
          />
        </template>
        <DynamicDetail
          presentation="summary"
          v-if="detail?.unit"
          menu="customer"
          sub-page="customer_detail"
          sub-module="business_unit_form"
          :entity="detail.unit as unknown as Record<string, unknown>"
          :column="2"
          :value-maps="detailValueMaps"
        >
          <!-- 所在地/上级单元为派生值，走插槽逃生舱 -->
          <template #detail:region="{ entity }">{{ regionOf(entity) || '-' }}</template>
          <template #detail:parentId="{ entity }">{{
            entity.parentName || '无（顶层单元）'
          }}</template>
          <!-- 系统字段不参与编排，固定尾插 -->
          <template #append>
            <ElDescriptionsItem label="单元编号">{{ detail.unit.code }}</ElDescriptionsItem>
            <!-- 审批状态：与列表同口径，有在途变更显示「变更审批中」 -->
            <ElDescriptionsItem label="审批状态">
              <ApprovalStatusTag :record="detail.unit" />
            </ElDescriptionsItem>
            <ElDescriptionsItem label="创建时间">{{
              detail.unit.createTime || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="更新时间">{{
              detail.unit.updateTime || '-'
            }}</ElDescriptionsItem>
          </template>
        </DynamicDetail>
        <ElEmpty v-else description="暂无单元数据" :image-size="60" />
      </DetailSection>

      <!-- 合同明细：列由「经营单元合同明细列」编排决定 -->
      <DetailSection :title="`合同明细 (${detail?.contracts.length || 0})`">
        <DynamicTable
          menu="customer"
          sub-page="customer_detail"
          sub-module="unit_contract_column"
          :data="(detail?.contracts || []) as unknown as Record<string, unknown>[]"
          size="small"
          empty-text="该单元下暂无有效合同"
        >
          <!-- 合同名称：点击跳合同列表并自动打开对应详情 -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="goContract(row.id as number)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- 合同状态列：与合同列表同口径（扫描件已归档显示为审批通过，配色一致，后附在审标记） -->
          <template #col:status="{ row }">
            <div class="contract-status-tags">
              <ElTag
                :type="contractStatusTagMap[getContractStatusDisplay(row.status)]"
                :style="contractStatusTagStyle(row.status)"
                size="small"
                disable-transitions
                >{{ getContractStatusDisplay(row.status) }}</ElTag
              >
              <ApprovalStatusBadge v-if="row.pendingAction" :status="row.pendingAction" />
            </div>
          </template>
          <!-- 归档状态列：与合同列表同口径，扫描件/原件归档各一个标签，都没有时显示「未归档」 -->
          <template #col:archiveStatus="{ row }">
            <div class="contract-status-tags">
              <ElTag
                v-for="label in getContractArchiveLabels(row)"
                :key="label"
                type="success"
                size="small"
                disable-transitions
              >
                {{ label }}
              </ElTag>
              <ElTag
                v-if="!getContractArchiveLabels(row).length"
                type="info"
                size="small"
                disable-transitions
              >
                未归档
              </ElTag>
            </div>
          </template>
        </DynamicTable>
      </DetailSection>

      <!-- 交付项目：按项目自身归属单元统计，与合同归属单元可以不一致 -->
      <DetailSection :title="`交付项目 (${detail?.deliveryProjects.length || 0})`">
        <DynamicTable
          menu="customer"
          sub-page="customer_detail"
          sub-module="unit_delivery_column"
          :data="(detail?.deliveryProjects || []) as unknown as Record<string, unknown>[]"
          size="small"
          empty-text="该单元下暂无交付项目"
        >
          <template #col:progress="{ row }">
            <ElProgress :percentage="Number(row.progress) || 0" :stroke-width="6" />
          </template>
          <template #col:status="{ row }">
            <ElTag
              :type="deliveryStatusTagMap[row.status as string] || 'info'"
              size="small"
              disable-transitions
            >
              {{ row.status }}
            </ElTag>
          </template>
        </DynamicTable>
      </DetailSection>

      <!-- 审批记录放在经营单元全部业务信息之后：审批单挂在所属客户名下，按单元编号筛出本单元的 -->
      <DetailSection title="审批记录">
        <ApprovalFlow
          v-if="detail?.unit"
          :key="`${detail.unit.customerId}-${detail.unit.id}`"
          entity-type="customer"
          :entity-id="detail.unit.customerId"
          hide-handle
          :flow-filter="filterUnitFlows"
        />
      </DetailSection>
    </div>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import {
    getBusinessUnitDetail,
    deliveryStatusTagMap,
    type BusinessUnitDetail
  } from '@/api/customerBusinessUnit'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import type { ApprovalFlowInstance } from '@/api/approvalFlow'
  // 合同状态/归档状态展示口径与合同列表共用
  import {
    CONTRACT_STATUS_TAG as contractStatusTagMap,
    contractStatusTagStyle,
    getContractStatusDisplay,
    getContractArchiveLabels
  } from '@/config/contractRules'
  import ApprovalStatusTag from './ApprovalStatusTag.vue'
  import { getBusinessUnitApprovalFlows } from './keyPersonApproval'

  defineOptions({ name: 'BusinessUnitDetailDialog' })

  const props = defineProps<{ open: boolean; unitId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const router = useRouter()
  const loading = ref(false)
  const detail = ref<BusinessUnitDetail | null>(null)
  // 单元状态编码→文案（只读详情里的 status 走 value-maps 转中文，不额外配色）
  // 无响应式依赖，不必是 computed
  const detailValueMaps: Record<string, Record<string, string>> = {
    status: { 0: '停用', 1: '启用' }
  }

  /** 从所属客户的审批流中按单元编号筛出本单元的新增/变更审批单 */
  function filterUnitFlows(flows: ApprovalFlowInstance[]) {
    return getBusinessUnitApprovalFlows(flows, detail.value?.unit.id)
  }

  /** 所在地拼接：省 / 市 */
  function regionOf(entity: Record<string, any>) {
    return [entity.province, entity.city].filter(Boolean).join(' / ')
  }

  /** 拉取单元详情（带乱序保护：仅接受最新一次请求的结果） */
  async function fetchDetail() {
    const id = props.unitId
    if (!id) {
      detail.value = null
      return
    }
    loading.value = true
    try {
      const { data } = await getBusinessUnitDetail(id)
      // 响应到达时已切换查看对象则丢弃过期数据
      if (id !== props.unitId) return
      detail.value = data
    } catch (error: any) {
      ElMessage.error(error.message || '获取经营单元详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 跳转合同列表并携带 detailId，自动打开对应合同详情 */
  function goContract(id: number) {
    router.push({ name: 'ContractList', query: { detailId: String(id) } })
  }

  // 打开或切换查看对象时重新拉取；口径回到默认「含下级」
  /** 关闭后清空：不清会在下次打开时闪一眼上一个单元的名称与指标 */
  function handleClosed() {
    detail.value = null
  }

  watch(
    () => [props.open, props.unitId],
    ([open]) => {
      if (!open) return
      // 切换查看对象时先清掉旧数据，否则请求在飞的这段时间标题与指标还是上一个单元的
      detail.value = null
      fetchDetail()
    }
  )
</script>

<style lang="scss" scoped>
  .unit-detail {
    display: flex;
    flex-direction: column;
    gap: 20px;

    // 业务量分组：一组一块，组内指标同行横向对照。
    // 分组语义由组标题承担，卡片不再上色——四套色标签会让九项指标同时抢视线。
  }

  // 合同状态标签与在审标记、扫描件/原件归档标签上下排列，与合同列表同样式
  .contract-status-tags {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
</style>
