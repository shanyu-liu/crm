<!-- 线索转商机审批单的申请内容只读回显：与线索详情同编排（线索列表/线索详情），
     客户单位取申请单定格值（审批通过前线索上的客户单位尚未回写） -->
<template>
  <section class="clue-snapshot">
    <h4>线索原始字段</h4>
    <DynamicDetail
      presentation="summary"
      menu="clue"
      sub-page="clue_list"
      sub-module="clue_detail"
      :entity="entity"
      :column="3"
    >
      <template #detail:customerId="{ entity: e }">{{ e.customerUnitName || '-' }}</template>
      <template #detail:regionPath="{ entity: e }">{{ formatClueRegion(e.regionPath) }}</template>
      <template #detail:contactName="{ entity: e }">{{ e.contactName || '-' }}</template>
      <template #detail:contactPhone="{ entity: e }">{{ e.contactPhone || '-' }}</template>
      <template #detail:contactAddress="{ entity: e }">{{ e.contactAddress || '-' }}</template>
      <template #detail:detail="{ entity: e }">
        <p class="clue-apply-text">{{ e.detail || '-' }}</p>
      </template>
      <template #detail:source="{ entity: e }">{{ sourceTypeMap[e.sourceType] || '-' }}</template>
      <template #detail:auditStatus="{ entity: e }">{{
        clueAuditStatusMap[e.auditStatus]?.label || '-'
      }}</template>
      <!-- 审批通过前尚无关联商机 -->
      <template #detail:convertedOpportunity>-</template>
    </DynamicDetail>
  </section>
  <section v-if="entity.opportunityFields" class="opportunity-snapshot">
    <h4>拟生成商机字段</h4>
    <div class="snapshot-grid">
      <div v-for="item in opportunityItems" :key="item.label"
        ><span>{{ item.label }}</span
        ><b>{{ item.value || '-' }}</b></div
      >
    </div>
    <DuplicateOpportunityMatches
      :matches="entity.duplicateMatches || []"
      @go="(link) => emit('go', link)"
    />
  </section>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  // 线索转商机申请内容：复用线索详情编排，插槽口径与 ClueDetailDrawer 只读态一致（跳转类交互不提供）
  import { formatClueRegion, sourceTypeMap, clueAuditStatusMap } from '@/api/clue'
  import { sourceMap, LEAD_LEVEL_OPTIONS, BUSINESS_TYPE_OPTIONS } from '@/api/opportunity'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DuplicateOpportunityMatches from './DuplicateOpportunityMatches.vue'

  defineOptions({ name: 'ClueApplyForm' })

  const props = defineProps<{ entity: Record<string, any> }>()
  const emit = defineEmits<{ go: [{ target: { type: 'opportunity'; id: number } }] }>()
  function optionLabel(options: Array<{ label: string; value: any }>, value: any) {
    return options.find((item) => item.value === value)?.label || value || '-'
  }

  function nestedValue(value: unknown) {
    if (value == null || value === '') return '-'
    if (Array.isArray(value))
      return value.map((item) => (Array.isArray(item) ? item.join('/') : item)).join('、') || '-'
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }

  const opportunityItems = computed(() => {
    const o = props.entity.opportunityFields || {}
    return [
      ['商机名称', o.name],
      ['所属客户', o.customerUnitName],
      ['联系人', o.contactName],
      ['联系人电话', o.contactPhone],
      ['联系地址', o.contactAddress],
      ['业务区域', o.businessRegion],
      ['行业线', o.industryLine || '-'],
      ['商机来源', sourceMap[o.source] || o.source],
      ['商机等级', optionLabel(LEAD_LEVEL_OPTIONS, o.leadLevel)],
      ['所属部门', o.deptName || o.deptId],
      ['线索获取日期', o.leadObtainDate],
      ['预算', o.budget],
      [
        '项目类型',
        Array.isArray(o.businessTypes)
          ? o.businessTypes.map((v: any) => optionLabel(BUSINESS_TYPE_OPTIONS, v)).join('、')
          : o.businessTypes
      ],
      ['招标公示链接', o.relatedTenderUrl],
      ['线索详情', o.detail],
      ['支撑型专属字段', nestedValue(o.supportFields)],
      ['紧密型专属字段', nestedValue(o.compactFields)]
    ].map(([label, value]) => ({ label, value }))
  })
</script>

<style scoped>
  .clue-snapshot h4 {
    margin: 0 0 10px;
  }

  .opportunity-snapshot {
    padding-top: 12px;
    margin-top: 18px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .opportunity-snapshot h4 {
    margin: 0 0 10px;
  }

  .snapshot-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 18px;
  }

  .snapshot-grid div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .snapshot-grid span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .snapshot-grid b {
    font-weight: 400;
    word-break: break-word;
    white-space: pre-wrap;
  }

  /* 线索详情多行文本：保留换行、长文本折行 */
  .clue-apply-text {
    margin: 0;
    line-height: 1.7;
    word-break: break-word;
    white-space: pre-wrap;
  }
</style>
