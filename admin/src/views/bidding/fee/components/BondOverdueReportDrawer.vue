<template>
  <ElDrawer v-model="visible" :title="title" size="1600px">
    <section v-loading="loading" class="report">
      <ElResult v-if="failed" icon="warning" title="保证金汇总加载失败">
        <template #extra>
          <ElButton @click="loadReport(requestedQuery)">重试</ElButton>
        </template>
      </ElResult>
      <template v-else-if="report">
        <div class="report-filters">
          <ElRadioGroup :model-value="periodKind" @change="changeKind">
            <ElRadioButton value="month">月报</ElRadioButton>
            <ElRadioButton value="quarter">季报</ElRadioButton>
            <ElRadioButton value="custom">自定义</ElRadioButton>
          </ElRadioGroup>
          <ElSelect
            v-if="periodKind !== 'custom'"
            :model-value="report.period.key"
            aria-label="汇总期间"
            @change="(period) => loadReport({ period })"
          >
            <ElOption
              v-for="period in periodOptions"
              :key="period.key"
              :label="periodLabel(period.key)"
              :value="period.key"
            />
          </ElSelect>
          <div v-else class="report-date-range">
            <ElDatePicker
              v-model="dateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              aria-label="自定义日期范围"
              :clearable="false"
              @change="loadCustomReport"
            />
          </div>
          <!-- 自定义与月报/季报同口径，只按结束日期判定，提示用户开始日期不影响结果 -->
          <span v-if="periodKind === 'custom'" class="report-date-hint">以结束日期为判定日</span>
          <ElSelect
            v-model="applicant"
            aria-label="申请人"
            placeholder="全部申请人"
            filterable
            clearable
          >
            <ElOption
              v-for="item in applicantOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
          <ElButton
            class="report-export"
            :icon="Document"
            :loading="exporting"
            @click="handleExport"
          >
            导出 Excel
          </ElButton>
        </div>
        <ElDescriptions v-if="!extension" :column="5" border class="report-metrics">
          <ElDescriptionsItem label="超期笔数">{{ totals.count }}</ElDescriptionsItem>
          <ElDescriptionsItem label="未回款总额（元）">{{
            amount(totals.balance)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="1–30 天（元）">{{
            amount(totals.within30)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="31–90 天（元）">{{
            amount(totals.within90)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="91 天及以上（元）">{{
            amount(totals.over90)
          }}</ElDescriptionsItem>
        </ElDescriptions>
        <div class="report-table">
          <ElTable
            :key="periodKind"
            :data="rows"
            :row-key="extension ? 'extensionId' : 'feeId'"
            border
            :empty-text="
              extension ? '该期间暂无获批的履约保证金延期' : '该期间暂无符合条件的超期保证金'
            "
          >
            <ElTableColumn label="费用申请ID" min-width="145">
              <template #default="{ row }">
                <ElButton link type="primary" @click="openFeeDetail(row.feeId, row.extensionId)">{{
                  row.code || row.feeId
                }}</ElButton>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="project" label="项目" min-width="240">
              <template #default="{ row }">
                <span class="text-cell" :title="row.project">{{ row.project }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="applicant" label="申请人" width="110" />
            <template v-if="extension">
              <ElTableColumn prop="oldDueDate" label="原预计回款时间" width="125">
                <template #default="{ row }">{{ row.oldDueDate || '—' }}</template>
              </ElTableColumn>
              <ElTableColumn prop="newDueDate" label="延期后预计回款时间" width="145" />
              <ElTableColumn prop="extensionDays" label="延期天数" width="100" sortable>
                <template #default="{ row }">{{ row.extensionDays ?? '—' }}</template>
              </ElTableColumn>
              <ElTableColumn prop="approvedOn" label="审批通过日期" width="125" sortable />
              <ElTableColumn prop="reason" label="延期原因" min-width="280">
                <template #default="{ row }">
                  <span class="text-cell" :title="row.reason">{{ row.reason || '—' }}</span>
                </template>
              </ElTableColumn>
            </template>
            <template v-else>
              <ElTableColumn prop="due" label="预计回款时间" width="115" />
              <ElTableColumn prop="overdueDays" label="超期天数" width="95" sortable />
              <ElTableColumn
                prop="balance"
                label="未确认金额(元)"
                width="145"
                align="right"
                sortable
              >
                <template #default="{ row }">{{ amount(row.balance) }}</template>
              </ElTableColumn>
              <ElTableColumn label="最新反馈" min-width="280">
                <template #default="{ row }">
                  <span class="text-cell" :title="row.feedback">{{ row.feedback || '—' }}</span>
                </template>
              </ElTableColumn>
              <ElTableColumn label="下次提醒时间" width="155">
                <template #default="{ row }">{{ row.nextRemindTime || '—' }}</template>
              </ElTableColumn>
            </template>
          </ElTable>
        </div>
      </template>
    </section>
    <FeeDetailDrawer
      v-model:open="detailOpen"
      :fee-id="detailId"
      :report-period="detailPeriod"
      :report-extension="extension"
      :report-extension-id="detailExtensionId"
      :initial-tab="extension ? 'extension' : 'split'"
      append-to-body
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { Document } from '@element-plus/icons-vue'
  import {
    getBondExtensionReport,
    getBondOverdueReport,
    type BondReportQuery,
    type BondReportKind,
    type BondExtensionReport,
    type BondOverdueReport
  } from '@/api/bidBondOverdueReport'
  import { useExcelExport } from '@/composables/useExcelExport'
  import { bondApplicantOptions, summarizeBondBalances } from '@/utils/bidBondOverduePeriods'
  import FeeDetailDrawer from './FeeDetailDrawer.vue'

  const visible = defineModel<boolean>('open', { required: true })
  const props = withDefaults(defineProps<{ period?: string; kind?: 'overdue' | 'extension' }>(), {
    kind: 'overdue'
  })
  const extension = computed(() => props.kind === 'extension')
  const title = computed(() => (extension.value ? '履约保证金延期汇总' : '投标保证金超期汇总'))
  const report = ref<BondOverdueReport | BondExtensionReport>()
  // 申请人存人员档案编号（D84），未选为 null；同名两人按编号各占一项
  const applicant = ref<number | null>(null)
  const requestedQuery = ref<BondReportQuery>()
  const dateRange = ref<[string, string]>()
  const periodKind = ref<BondReportKind>('month')
  const loading = ref(false)
  const failed = ref(false)
  const detailOpen = ref(false)
  const detailId = ref<number | null>(null)
  const detailExtensionId = ref<number>()
  const detailPeriod = ref<string>()
  let reportRequest = 0

  const periodOptions = computed(
    () =>
      report.value?.periods.filter(
        (item) => item.kind === periodKind.value && item.kind !== 'custom'
      ) || []
  )
  const rows = computed(() =>
    (report.value?.rows || []).filter(
      // 按人员档案编号精确匹配，缺编号的行不按姓名兜底（清空时下拉可能回传 undefined/空串，一并按未选处理）
      (row) => !applicant.value || row.applicantId === applicant.value
    )
  )
  const applicantOptions = computed(() => bondApplicantOptions(report.value?.rows || []))
  const totals = computed(() => summarizeBondBalances(rows.value.filter((row) => 'balance' in row)))
  const { exporting, handleExport } = useExcelExport({
    fetchAll: async () => rows.value,
    columns: () => [
      { prop: 'code', label: '费用申请ID', formatter: (value, row) => String(value || row.feeId) },
      { prop: 'project', label: '项目' },
      { prop: 'applicant', label: '申请人' },
      ...(extension.value
        ? [
            { prop: 'oldDueDate', label: '原预计回款时间' },
            { prop: 'newDueDate', label: '延期后预计回款时间' },
            { prop: 'extensionDays', label: '延期天数' },
            { prop: 'approvedOn', label: '审批通过日期' },
            { prop: 'reason', label: '延期原因' }
          ]
        : [
            { prop: 'due', label: '预计回款时间' },
            { prop: 'overdueDays', label: '超期天数' },
            { prop: 'balance', label: '未确认金额(元)' },
            { prop: 'feedback', label: '最新反馈' },
            { prop: 'nextRemindTime', label: '下次提醒时间' }
          ])
    ],
    fileName: () => `${title.value}-${report.value?.period.key}`,
    mainSheetName: '明细'
  })
  const cny = new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
  const amount = (value: number) => cny.format(value)

  function periodLabel(key: string) {
    const [year, unit] = key.split('-')
    return unit.startsWith('Q')
      ? `${year} 年第 ${unit.slice(1)} 季度`
      : `${year} 年 ${Number(unit)} 月`
  }

  async function loadReport(query?: BondReportQuery) {
    const request = ++reportRequest
    requestedQuery.value = query
    loading.value = true
    failed.value = false
    try {
      const { data } = await (extension.value
        ? getBondExtensionReport(query)
        : getBondOverdueReport(query))
      if (request !== reportRequest) return
      report.value = data
      periodKind.value = data.period.kind
      if (data.period.kind === 'custom' && data.period.start) {
        dateRange.value = [data.period.start, data.period.end]
      }
      // 切换期间后所选申请人不在新选项里就清空（按编号判定）
      if (!applicantOptions.value.some((item) => item.value === applicant.value)) {
        applicant.value = null
      }
    } catch {
      if (request === reportRequest) failed.value = true
    } finally {
      if (request === reportRequest) loading.value = false
    }
  }

  function changeKind(kind: string | number | boolean | undefined) {
    if (kind === 'custom') {
      periodKind.value = 'custom'
      dateRange.value = undefined
      return
    }
    const selected = report.value?.periods.find((item) => item.kind === kind)
    if (selected) {
      periodKind.value = selected.kind
      dateRange.value = undefined
      loadReport({ period: selected.key })
    }
  }

  function loadCustomReport(value: [string, string] | null) {
    if (!value?.[0] || !value[1]) return
    loadReport({ startDate: value[0], endDate: value[1] })
  }

  function openFeeDetail(feeId: number, extensionId?: number) {
    if (!report.value) return
    detailId.value = feeId
    detailExtensionId.value = extension.value ? extensionId : undefined
    detailPeriod.value = report.value.period.key
    detailOpen.value = true
  }

  watch(
    [visible, () => props.period, () => props.kind],
    ([open, period, kind], [, , previousKind]) => {
      if (kind !== previousKind) {
        report.value = undefined
        detailOpen.value = false
      }
      if (open) loadReport(period ? { period } : undefined)
      else {
        reportRequest++
        report.value = undefined
        applicant.value = null
        dateRange.value = undefined
        detailOpen.value = false
      }
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .report {
    min-height: 80px;
  }

  .report-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    align-items: center;
    margin-bottom: 16px;

    .el-select {
      width: 170px;
    }
  }

  .report-date-range {
    flex: none;
    width: 260px;
    max-width: 100%;

    :deep(.el-date-editor.el-range-editor) {
      box-sizing: border-box;
      width: 100%;
    }
  }

  .report-date-hint {
    font-size: var(--el-font-size-extra-small);
    color: var(--el-text-color-secondary);
  }

  .report-metrics {
    margin-bottom: 16px;
  }

  .report-export {
    margin-left: auto;
  }

  .report-table {
    width: 100%;
    overflow-x: auto;
  }

  .report-table :deep(.el-table) {
    width: 100%;
  }

  .report-table :deep(.el-table__cell) {
    vertical-align: top;
  }

  .text-cell {
    display: -webkit-box;
    overflow: hidden;
    line-height: 1.5;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
</style>
