<!-- 商机基本信息只读展示：待分配详情、公海池详情共用，保证字段与样式一致 -->
<template>
  <ElDescriptions :column="2" border>
    <ElDescriptionsItem label="商机名称">{{ detail.name }}</ElDescriptionsItem>
    <ElDescriptionsItem label="客户名称">{{ detail.customerName || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="预算(万元)">
      {{ detail.budget != null ? detail.budget.toLocaleString() : '-' }}
    </ElDescriptionsItem>
    <ElDescriptionsItem label="预计签约时间">{{
      detail.expectedCloseDate || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目性质">{{
      projectTypeMap[detail.projectType] || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目周期">{{
      detail.projectCycle ? detail.projectCycle + ' 个月' : '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目类型" :span="2">{{
      mapMultiLabels(BUSINESS_TYPE_OPTIONS, detail.businessTypes)
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="商机来源">{{ sourceMap[detail.source] || '-' }}</ElDescriptionsItem>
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
    <ElDescriptionsItem label="人员配置" :span="2">{{
      detail.staffRequirement || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="商机描述" :span="2">{{
      detail.description || '-'
    }}</ElDescriptionsItem>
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
  </ElDescriptions>
</template>

<script setup lang="ts">
  import {
    projectTypeMap,
    sourceMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    LABOR_SERVICE_OPTIONS,
    SERVICE_POST_OPTIONS,
    SUBCONTRACT_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'

  defineOptions({ name: 'OpportunityBasicInfo' })

  defineProps<{ detail: Opportunity }>()

  // 经济责任承担枚举映射：1甲方 2我方
  const economicRespMap: Record<number, string> = { 1: '甲方', 2: '我方' }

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
