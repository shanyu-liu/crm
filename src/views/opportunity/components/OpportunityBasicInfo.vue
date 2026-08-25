<!-- 商机基本信息只读展示：待分配详情、公海池详情共用，保证字段与样式一致 -->
<template>
  <DynamicDetail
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
      entity.budget != null ? entity.budget.toLocaleString() : '-'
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
        >{{ detail.relatedTenderUrl }}</ElLink
      >
      <span v-else>{{ detail.relatedTenderUrl || '-' }}</span>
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
    <!-- 尾部固定：系统字段(ID/负责人/状态/时间)，不参与编排 -->
    <template #append>
      <ElDescriptionsItem label="商机编号">{{ detail.code ?? '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="负责人">{{ detail.ownerName || '公海池' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="创建人">{{ detail.creatorName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="商机状态">
        <ElTag :type="stageTagMap[detail.stage]?.tagType" size="small" disable-transitions>
          {{ stageTagMap[detail.stage]?.label }}
        </ElTag>
      </ElDescriptionsItem>
      <ElDescriptionsItem label="下次跟进">
        <span :class="{ 'overdue-text': isOverdue(detail.nextFollowTime) }">
          {{ detail.nextFollowTime || '-' }}
        </span>
      </ElDescriptionsItem>
      <ElDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</ElDescriptionsItem>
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
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import {
    sourceMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    LABOR_SERVICE_OPTIONS,
    SERVICE_POST_OPTIONS,
    SUBCONTRACT_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'

  defineOptions({ name: 'OpportunityBasicInfo' })

  const props = defineProps<{ detail: Opportunity }>()

  // 经济责任承担枚举映射：1甲方 2我方
  const economicRespMap: Record<number, string> = { 1: '甲方', 2: '我方' }

  // 配置驱动详情：编码→文案映射(商机来源)，与详情页取值口径一致
  const detailValueMaps = computed(() => ({ source: sourceMap }))

  // 关联招标公示链接安全校验：仅放行 http/https，防止 javascript: 等危险协议注入
  const safeTenderUrl = computed(() => {
    const raw = props.detail?.relatedTenderUrl?.trim()
    if (!raw) return ''
    try {
      const url = new URL(raw)
      return url.protocol === 'http:' || url.protocol === 'https:' ? raw : ''
    } catch {
      return ''
    }
  })

  /** 判断下次跟进时间是否逾期 */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }

  /** 省市级联多选值 [['广东省','广州市'], ...] 转可读文本 */
  function formatLocations(locations?: string[][]) {
    if (!locations || !locations.length) return '-'
    return locations.map((path) => path.join('/')).join('、')
  }
</script>

<style lang="scss" scoped>
  .overdue-text {
    color: var(--el-color-danger);
  }
</style>
