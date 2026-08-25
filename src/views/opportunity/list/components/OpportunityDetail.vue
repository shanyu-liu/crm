<!-- 商机详情抽屉：基本信息、成本测算、跟进记录时间轴，含添加跟进与发起成本测算 -->
<template>
  <ElDrawer v-model="visible" title="商机详情" size="960px">
    <div v-loading="loading" class="detail-wrap">
      <template v-if="detail">
        <!-- 基本信息 -->
        <DetailSection title="基本信息" class="annot-oppo-list-field-basic-info">
          <!-- 只读态显示操作日志/编辑，编辑态显示保存/取消 -->
          <template #actions>
            <template v-if="!editMode">
              <AuditLogButton entity-type="opportunity" :entity-id="opportunityId" />
              <ElButton link type="primary" @click="editMode = true">编辑</ElButton>
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <OpportunityInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            @success="handleSaved"
          />
          <DynamicDetail
            v-else
            menu="opportunity"
            sub-page="opportunity_detail"
            sub-module="basic_info"
            :entity="detail || {}"
            :column="2"
            :value-maps="detailValueMaps"
          >
            <!-- 派生/格式化/不规则渲染字段(顺序由编排决定，插槽仅提供渲染) -->
            <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
            <template #detail:budget="{ entity }">{{
              entity.budget?.toLocaleString() ?? '-'
            }}</template>
            <template #detail:businessTypes="{ entity }">{{
              mapMultiLabels(BUSINESS_TYPE_OPTIONS, entity.businessTypes)
            }}</template>
            <template #detail:deptId="{ entity }">{{ entity.deptName || '-' }}</template>
            <template #detail:relatedTenderUrl>
              <ElLink
                v-if="safeTenderUrl"
                :href="safeTenderUrl"
                type="primary"
                target="_blank"
                rel="noopener noreferrer"
                >{{ detail?.relatedTenderUrl }}</ElLink
              >
              <span v-else>{{ detail?.relatedTenderUrl || '-' }}</span>
            </template>
            <template #detail:leadLevel="{ entity }">
              <ElTag
                v-if="entity.leadLevel && leadLevelTagMap[entity.leadLevel]"
                :type="leadLevelTagMap[entity.leadLevel].tagType"
                size="small"
                disable-transitions
              >
                {{ leadLevelTagMap[entity.leadLevel].label }}
              </ElTag>
              <span v-else>-</span>
            </template>
            <!-- 尾部固定：条件字段(来源线索)+系统字段(ID/负责人/时间/状态)，不参与编排 -->
            <template #append>
              <ElDescriptionsItem v-if="detail?.source === 5" label="来源线索">
                <ElButton
                  v-if="detail?.sourceClueId"
                  link
                  type="primary"
                  @click="viewSourceClue(detail.sourceClueId)"
                  >{{
                    detail.sourceClueName
                      ? `${detail.sourceClueName}（线索#${detail.sourceClueId}）`
                      : `线索#${detail.sourceClueId}`
                  }}</ElButton
                >
                <span v-else>-</span>
              </ElDescriptionsItem>
              <!-- 转化去向：本商机立项后创建的招投标项目，可点击跳招投标列表并打开详情 -->
              <ElDescriptionsItem v-if="detail?.biddingId" label="转化招投标项目">
                <ElButton link type="primary" @click="viewRelatedBidding(detail.biddingId)">{{
                  detail.biddingName || `项目#${detail.biddingId}`
                }}</ElButton>
              </ElDescriptionsItem>
              <!-- 溯源实体：合同到期线索转化而来，关联原始合同，可点击跳合同列表并打开详情 -->
              <ElDescriptionsItem v-if="detail?.sourceRefType === 3" label="关联合同">
                <ElButton
                  v-if="detail?.sourceRefId"
                  link
                  type="primary"
                  @click="viewSourceRef(3, detail.sourceRefId)"
                  >{{ formatSourceRefLabel('合同') }}</ElButton
                >
                <span v-else>-</span>
              </ElDescriptionsItem>
              <!-- 溯源实体：投标未中标线索转化而来，关联原始招投标项目，可点击跳招投标列表并打开详情 -->
              <ElDescriptionsItem v-else-if="detail?.sourceRefType === 4" label="关联招投标项目">
                <ElButton
                  v-if="detail?.sourceRefId"
                  link
                  type="primary"
                  @click="viewSourceRef(4, detail.sourceRefId)"
                  >{{ formatSourceRefLabel('项目') }}</ElButton
                >
                <span v-else>-</span>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="商机编号">{{ detail?.code }}</ElDescriptionsItem>
              <ElDescriptionsItem label="负责人">{{
                detail?.ownerName || (detail?.assignStatus === 1 ? '待分配' : '公海池')
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建人">{{
                detail?.creatorName || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{
                detail?.createTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{{
                detail?.updateTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="商机状态">
                <ElTag :type="stageTagMap[detail?.stage]?.tagType" size="small" disable-transitions>
                  {{ stageTagMap[detail?.stage]?.label }}
                </ElTag>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="下次跟进">
                <span :class="{ 'overdue-text': isOverdue(detail?.nextFollowTime ?? null) }">
                  {{ detail?.nextFollowTime || '-' }}
                </span>
              </ElDescriptionsItem>
              <!-- 支撑型专属字段：项目类型含支撑型时展示 -->
              <template v-if="detail.businessTypes?.includes(1)">
                <ElDescriptionsItem label="人力资源服务类型" :span="2">{{
                  mapMultiLabels(LABOR_SERVICE_OPTIONS, detail.supportFields?.laborServiceTypes)
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="服务岗位类型" :span="2">{{
                  mapMultiLabels(SERVICE_POST_OPTIONS, detail.supportFields?.servicePostTypes)
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="需求人员总规模">{{
                  detail.supportFields?.staffScale ?? '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="人员到岗周期">{{
                  detail.supportFields?.arrivalPeriod || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="服务合同周期">{{
                  detail.supportFields?.serviceContractPeriod || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="要求驻点服务人数">{{
                  detail.supportFields?.stationedStaffCount || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="社保公积金缴纳要求" :span="2">{{
                  detail.supportFields?.socialSecurityReq || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="薪酬福利标准" :span="2">{{
                  detail.supportFields?.salaryStandard || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="人员管理要求" :span="2">{{
                  detail.supportFields?.staffMgmtReq || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="项目服务地点" :span="2">{{
                  formatLocations(detail.supportFields?.serviceLocations)
                }}</ElDescriptionsItem>
              </template>
              <!-- 紧密型专属字段：项目类型含紧密型时展示 -->
              <template v-if="detail.businessTypes?.includes(2)">
                <ElDescriptionsItem label="工程分包类型" :span="2">{{
                  mapMultiLabels(SUBCONTRACT_OPTIONS, detail.compactFields?.subcontractTypes)
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="项目地点" :span="2">{{
                  formatLocations(detail.compactFields?.projectLocations)
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="项目总工期">{{
                  detail.compactFields?.totalDuration || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="经济责任承担">{{
                  economicRespMap[detail.compactFields?.economicResponsibility ?? 0] || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="工程质量验收标准" :span="2">{{
                  detail.compactFields?.qualityStandard || '-'
                }}</ElDescriptionsItem>
              </template>
            </template>
          </DynamicDetail>
        </DetailSection>

        <!-- 成本测算：文件版本历史，支持在线预览、下载、上传新版本 -->
        <DetailSection title="成本测算" class="annot-oppo-list-field-cost-estimation">
          <template #actions>
            <AuditLogButton entity-type="opportunityCost" :entity-id="opportunityId" />
            <ElButton v-if="canEstimate" link type="primary" @click="costVisible = true">
              {{ detail.costEstimations.length ? '重新测算' : '发起测算' }}
            </ElButton>
          </template>
          <!-- 成本测算版本历史表：version派生V{n}/fileSize的formatSize走插槽,操作走#actions -->
          <DynamicTable
            v-if="detail.costEstimations.length"
            menu="opportunity"
            sub-page="opportunity_detail"
            sub-module="cost_estimation_column"
            :data="detail.costEstimations as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            :action-width="120"
            empty-text="暂无成本测算"
          >
            <template #col:version="{ row }">V{{ row.version }}</template>
            <template #col:fileSize="{ row }">{{ formatSize(row.fileSize as number) }}</template>
            <template #actions="{ row }">
              <ElButton
                v-if="isPreviewable(row.fileName as string)"
                link
                type="primary"
                @click="handlePreview(row.fileName as string)"
                >预览</ElButton
              >
              <ElButton link type="primary" @click="downloadFile(row.fileName as string)"
                >下载</ElButton
              >
            </template>
          </DynamicTable>
          <ElEmpty v-else description="暂无成本测算" :image-size="60" />
        </DetailSection>

        <!-- 跟进记录时间轴 -->
        <DetailSection title="跟进记录">
          <template #actions>
            <AuditLogButton entity-type="opportunityFollow" :entity-id="opportunityId" />
            <ElButton link type="primary" :icon="Plus" @click="followVisible = true"
              >添加跟进记录</ElButton
            >
          </template>
          <ElTimeline v-if="followList.length" class="annot-oppo-list-field-follow-timeline">
            <ElTimelineItem
              v-for="item in followList"
              :key="item.id"
              :timestamp="item.createTime"
              placement="top"
            >
              <div class="follow-item">
                <span class="follow-type">{{ item.followType }}</span>
                <ElTag size="small" disable-transitions>{{ stageTagMap[item.stage]?.label }}</ElTag>
              </div>
              <p class="follow-content">{{ item.content }}</p>
              <p v-if="item.nextPlan" class="follow-plan">下次计划：{{ item.nextPlan }}</p>
              <p v-if="item.nextFollowTime" class="follow-plan"
                >下次跟进：{{ item.nextFollowTime }}</p
              >
              <p class="follow-operator">操作人：{{ item.operator }}</p>
            </ElTimelineItem>
          </ElTimeline>
          <ElEmpty v-else description="暂无跟进记录" :image-size="60" />
        </DetailSection>

        <!-- 审批流程：独立展示本商机的审批流，为后续接入审批流系统预留 -->
        <DetailSection :title="`审批流程 (${approvalCount})`">
          <ApprovalFlow
            entity-type="opportunity"
            :entity-id="detail.id ?? null"
            @count-change="approvalCount = $event"
          />
        </DetailSection>
      </template>
    </div>

    <!-- 添加跟进记录弹窗 -->
    <FollowForm
      v-model:open="followVisible"
      :opportunity-id="opportunityId"
      @success="handleUpdated"
    />
    <!-- 成本测算弹窗 -->
    <CostEstimationForm
      v-model:open="costVisible"
      :opportunity-id="opportunityId"
      :has-estimation="!!detail?.costEstimations.length"
      @success="handleUpdated"
    />
    <!-- 成本测算文件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
    <!-- 来源线索详情抽屉：查看本商机由哪个线索转化而来 -->
    <ClueDetailDrawer v-model:open="clueDetailVisible" :clue-id="sourceClueId" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getOpportunityDetail,
    getFollowList,
    sourceMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    LABOR_SERVICE_OPTIONS,
    SERVICE_POST_OPTIONS,
    SUBCONTRACT_OPTIONS,
    type Opportunity,
    type FollowRecord
  } from '@/api/opportunity'
  import { formatRefLabel } from '@/utils/businessCode'
  import FollowForm from './FollowForm.vue'
  import CostEstimationForm from './CostEstimationForm.vue'
  import OpportunityInfoEdit from './OpportunityInfoEdit.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ClueDetailDrawer from '@/views/clue/list/components/ClueDetailDrawer.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'

  defineOptions({ name: 'OpportunityDetail' })

  const props = defineProps<{ open: boolean; opportunityId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const router = useRouter()

  const visible = ref(false)
  const loading = ref(false)
  const detail = ref<Opportunity | null>(null)
  const followList = ref<FollowRecord[]>([])
  const followVisible = ref(false)
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」区块标题括号数字
  const approvalCount = ref(0)
  const costVisible = ref(false)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof OpportunityInfoEdit>>()
  // 来源线索详情抽屉可见性 + 当前查看的线索 ID
  const clueDetailVisible = ref(false)
  const sourceClueId = ref<number | null>(null)

  /** 查看本商机的来源线索详情 */
  function viewSourceClue(id: number) {
    sourceClueId.value = id
    clueDetailVisible.value = true
  }

  /** 溯源实体展示文本：与线索列表/详情同源，统一输出「名称（编号）」，编号快照缺失时回落主键 */
  function formatSourceRefLabel(typeLabel: string) {
    return formatRefLabel(
      {
        id: detail.value?.sourceRefId,
        code: detail.value?.sourceRefCode,
        name: detail.value?.sourceRefName
      },
      typeLabel
    )
  }

  /** 查看溯源实体：合同到期(3)→合同列表、投标未中标(4)→招投标列表，带 detailId 自动打开详情 */
  function viewSourceRef(refType: number, refId: number) {
    const routeName = refType === 3 ? 'ContractList' : 'BiddingList'
    router.push({ name: routeName, query: { detailId: String(refId) } })
  }

  /** 查看本商机立项转化出的招投标项目：跳招投标列表并带 detailId 自动打开详情 */
  function viewRelatedBidding(biddingId: number) {
    router.push({ name: 'BiddingList', query: { detailId: String(biddingId) } })
  }

  // 成本测算文件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  /** 打开文件预览弹窗 */
  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  /** 文件大小格式化（KB → KB/MB） */
  function formatSize(kb: number) {
    if (!kb) return '-'
    return kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB'
  }

  /** 判断下次跟进时间是否逾期 */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }

  // 经济责任承担枚举映射：1甲方 2我方
  const economicRespMap: Record<number, string> = { 1: '甲方', 2: '我方' }

  // 配置驱动详情：编码→文案映射(商机来源)，线索等级/招标链接等不规则渲染走 #detail 插槽
  const detailValueMaps = computed(() => ({ source: sourceMap }))

  // 关联招标公示链接安全校验：仅放行 http/https，防止 javascript: 等危险协议注入
  const safeTenderUrl = computed(() => {
    const raw = detail.value?.relatedTenderUrl?.trim()
    if (!raw) return ''
    try {
      const url = new URL(raw)
      return url.protocol === 'http:' || url.protocol === 'https:' ? raw : ''
    } catch {
      return ''
    }
  })

  /** 省市级联多选值 [['广东省','广州市'], ...] 转可读文本 */
  function formatLocations(locations?: string[][]) {
    if (!locations || !locations.length) return '-'
    return locations.map((path) => path.join('/')).join('、')
  }

  // 活跃跟进阶段(待跟进/跟进中/谈判中)可发起或重新测算；终止/转招投标/无效态不可
  const canEstimate = computed(() => !!detail.value && [1, 2, 3].includes(detail.value.stage))

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.opportunityId) {
        editMode.value = false
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function loadDetail() {
    if (!props.opportunityId) return
    loading.value = true
    try {
      const [detailRes, followRes] = await Promise.all([
        getOpportunityDetail(props.opportunityId),
        getFollowList(props.opportunityId)
      ])
      detail.value = detailRes.data
      followList.value = followRes.data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取商机详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 跟进/成本测算提交后刷新详情与父列表 */
  function handleUpdated() {
    loadDetail()
    emit('refresh')
  }

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;

    .follow-item {
      display: flex;
      align-items: center;
      gap: 8px;

      .follow-type {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .follow-content {
      margin: 6px 0;
      color: var(--el-text-color-regular);
      line-height: 1.6;
    }

    .follow-plan,
    .follow-operator {
      margin: 2px 0;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .overdue-text {
      color: var(--el-color-danger);
    }
  }
</style>
