<!-- 爬虫配置页面：多平台自助配置，支持自定义 URL、关键词、抓取频率的增删改查 -->
<template>
  <div class="crawler-config">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="平台编号">
          <ElInput
            v-model="filter.code"
            placeholder="按平台编号搜索"
            clearable
            @input="handleFilterInput"
          />
        </ElFormItem>
        <ElFormItem label="客户单位">
          <RemoteNameSelect
            v-model="filter.name"
            :fetcher="searchCrawlerCustomerUnitNames"
            placeholder="请选择客户单位"
            @change="handleSearch"
          />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="filter.status" placeholder="全部状态" clearable @change="handleSearch">
            <ElOption
              v-for="o in crawlerStatusOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="登录账号">
          <ElInput
            v-model="filter.account"
            placeholder="按登录账号搜索"
            clearable
            @input="handleFilterInput"
          />
        </ElFormItem>
        <ElFormItem label="抓取关键词">
          <ElInput
            v-model="filter.keywords"
            placeholder="按关键词搜索"
            clearable
            @input="handleFilterInput"
          />
        </ElFormItem>
        <ElFormItem label="抓取频率">
          <ElSelect v-model="filter.frequency" placeholder="全部" clearable @change="handleSearch">
            <ElOption
              v-for="o in frequencyOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filter.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
            @change="handleSearch"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 列表 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <div class="header-actions">
          <ElButton
            v-if="can('export')"
            :icon="Document"
            :loading="exporting"
            @click="handleExport"
          >
            导出 Excel
          </ElButton>
          <ElButton v-if="can('import')" :icon="Upload" @click="importVisible = true">
            批量导入
          </ElButton>
          <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
          <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd">
            新增平台配置
          </ElButton>
        </div>
      </div>
      <div class="table-container">
        <DynamicTable
          menu="system_config"
          sub-page="sys_crawler"
          sub-module="crawler_list"
          :data="list"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="crawlerTagMaps"
          :action-width="300"
          height="100%"
          empty-text="暂无平台配置"
          @columns-loaded="onColumnsLoaded"
        >
          <template #col:name="{ row }">{{ row.customerUnitName || '-' }}</template>
          <!-- 抓取频率：枚举映射为中文 -->
          <template #col:frequency="{ row }">{{ FREQUENCY_MAP[row.frequency] || '-' }}</template>
          <!-- 抓取时间：多时间点拼接 -->
          <template #col:crawlTimes="{ row }">{{ formatCrawlTimes(row.crawlTimes) }}</template>
          <!-- 登录密码：脱敏展示 -->
          <template #col:password>****</template>
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="handleViewDetail(row as CrawlerPlatform)"
            >
              详情
            </ElButton>
            <ElButton
              v-if="can('enable')"
              link
              type="primary"
              @click="handleToggleStatus(row as CrawlerPlatform)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as CrawlerPlatform)"
            >
              删除
            </ElButton>
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="crawlerPlatform"
              :entity-id="(row as CrawlerPlatform).id"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 新增弹窗（编辑已迁入详情抽屉就地编辑） -->
    <PlatformFormDialog v-model:open="dialogVisible" @success="fetchList" />

    <ImportDialog
      v-model="importVisible"
      object-name="爬虫平台配置"
      :fields="CRAWLER_IMPORT_FIELDS"
      :notice="CRAWLER_IMPORT_NOTICE"
      :preload="loadCustomerOptions"
      :enrich="enrichImportRow"
      :submit-row="addCrawlerPlatform"
      @success="fetchList"
    />

    <!-- 详情抽屉（含基本信息就地编辑） -->
    <PlatformDetailDrawer
      v-model:open="detailVisible"
      :detail="detailPlatform"
      :can-edit="can('edit')"
      :can-view-password="can('view-password')"
      @refresh="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document, Upload } from '@element-plus/icons-vue'
  import {
    getCrawlerPlatformList,
    addCrawlerPlatform,
    updateCrawlerPlatformStatus,
    deleteCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchCrawlerCustomerUnitNames } from '@/components/business/RemoteNameSelect/sources'
  import { useCrawlerExport } from './exportConfig'
  import PlatformFormDialog from './components/PlatformFormDialog.vue'
  import PlatformDetailDrawer from './components/PlatformDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import { enrichCrawlerImportRow } from './importRows'
  import { CRAWLER_IMPORT_FIELDS } from './importFields'
  import { getCustomerOptions, gradeTagMap } from '@/api/customer'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { errorText } from '@/utils/errorText'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'CrawlerConfig' })

  // 按钮权限：行内操作全部无权限时整列隐藏；详情抽屉内的编辑、查看密码由本页传入
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:crawler:${action}`)
  const hasAnyRowAction = computed(() =>
    ['detail', 'enable', 'delete', 'audit-log'].some((a) => can(a))
  )

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('crawler-config')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 平台状态选项与名称：取字典 crawler_status
  const { options: crawlerStatusOptions, labelMap: crawlerStatusLabels } =
    useDictOptions('crawler_status')
  // 抓取频率选项与名称：取字典 crawler_frequency
  const { options: frequencyOptions, labelMap: frequencyLabels } =
    useDictOptions('crawler_frequency')

  // 抓取频率名称映射：字典未加载时用原文兜底
  const FREQUENCY_MAP = computed<Record<string, string>>(() => ({
    daily: '每天',
    weekly: '每周',
    ...frequencyLabels.value
  }))

  // 列表 tag 列配色：状态启用/停用（沿用页面既有绿色/灰色规则，注入 DynamicTable）；文案取字典，原文兜底
  const crawlerTagMaps = computed(() => ({
    customerGrade: gradeTagMap,
    status: {
      '1': { tagType: 'success' as const, label: crawlerStatusLabels.value['1'] || '启用' },
      '0': { tagType: 'info' as const, label: crawlerStatusLabels.value['0'] || '停用' }
    }
  }))

  // 多个抓取时间点以逗号拼接展示，兼容历史单值字符串
  function formatCrawlTimes(times: string[] | string | undefined): string {
    const arr = Array.isArray(times) ? times : times ? [times] : []
    const cleaned = arr.map((t) => String(t).trim()).filter(Boolean)
    return cleaned.length ? cleaned.join('，') : '-'
  }

  const loading = ref(false)
  const list = ref<CrawlerPlatform[]>([])
  const filter = reactive<{
    code: string
    name: string
    status: number | ''
    account: string
    keywords: string
    frequency: 'daily' | 'weekly' | ''
    dateRange: [string, string] | undefined
  }>({
    code: '',
    name: '',
    status: '',
    account: '',
    keywords: '',
    frequency: '',
    dateRange: undefined
  })
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  // 新增弹窗状态
  const dialogVisible = ref(false)
  const importVisible = ref(false)

  const CRAWLER_IMPORT_NOTICE = [
    '导入仅新增平台配置；登录账号和登录密码均为选填。',
    '客户单位选填，填写时须为审批通过的客户档案的全称；账号最多100个字符；平台URL须以 http:// 或 https:// 开头。',
    '抓取时间可填多个 HH:mm 时间点，以逗号、中文逗号或顿号分隔；时间会去重并按先后排序。'
  ]

  function enrichImportRow(payload: Record<string, unknown>) {
    const errors = enrichCrawlerImportRow(payload)
    const customerName = String(payload.name ?? '').trim()
    delete payload.name
    // 客户单位选填：留空则不关联客户；填写时才校验须唯一匹配审批通过的客户档案
    if (!customerName) {
      payload.customerId = null
      return errors
    }
    const matches = customerOptions.value.filter((option) => option.name === customerName)
    if (matches.length !== 1) {
      errors.push(`客户单位「${customerName}」须唯一匹配审批通过的客户档案`)
    } else {
      payload.customerId = matches[0].id
    }
    return errors
  }

  const customerOptions = ref<{ id: number; name: string }[]>([])

  // 详情抽屉状态
  const detailVisible = ref(false)
  const detailPlatform = ref<CrawlerPlatform | null>(null)

  /** 打开某平台配置的详情抽屉 */
  function handleViewDetail(row: CrawlerPlatform) {
    detailPlatform.value = row
    detailVisible.value = true
  }

  /** 构造查询参数：列表与导出共用，避免筛选项两处维护漂移 */
  function buildQuery() {
    return {
      // 按平台编号模糊匹配：列表展示的是业务编号，数字 id 已不对外暴露
      code: filter.code || undefined,
      name: filter.name || undefined,
      status: filter.status === '' ? undefined : filter.status,
      account: filter.account || undefined,
      keywords: filter.keywords || undefined,
      frequency: filter.frequency || undefined,
      startTime: filter.dateRange?.[0],
      endTime: filter.dateRange?.[1]
    }
  }

  /** 加载平台配置列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCrawlerPlatformList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      list.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取平台配置失败'))
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一致,按当前筛选拉全量
  const { exporting, handleExport } = useCrawlerExport(
    () => fetchAllPages((p) => getCrawlerPlatformList({ ...buildQuery(), ...p })),
    listColumns,
    hiddenCodes,
    crawlerTagMaps
  )

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 文本类筛选（编号、账号、关键词）防抖自动查询（3.5.8.1-5）；客户单位为下拉，选中即查询
  const handleFilterInput = useDebounceFn(handleSearch, 300)

  function handleReset() {
    filter.code = ''
    filter.name = ''
    filter.status = ''
    filter.account = ''
    filter.keywords = ''
    filter.frequency = ''
    filter.dateRange = undefined
    pagination.page = 1
    fetchList()
  }

  function handleAdd() {
    dialogVisible.value = true
  }

  async function handleToggleStatus(row: CrawlerPlatform) {
    const next = row.status === 1 ? 0 : 1
    // 启用、停用与删除一致，先二次确认（3.5.8.1-4）
    const tip =
      next === 1
        ? `确定启用平台配置「${row.name}」吗？启用后该平台按配置的频率定时抓取。`
        : `确定停用平台配置「${row.name}」吗？停用后该平台定时抓取停止。`
    try {
      await ElMessageBox.confirm(tip, '提示', { type: 'warning' })
      await updateCrawlerPlatformStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '操作失败'))
    }
  }

  async function handleDelete(row: CrawlerPlatform) {
    try {
      await ElMessageBox.confirm(
        `确定删除平台配置「${row.name}」吗？删除后该平台定时抓取停止。已抓取过线索的平台不能删除，只能停用。`,
        '提示',
        { type: 'warning' }
      )
      await deleteCrawlerPlatform(row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (list.value.length === 1 && pagination.page > 1) pagination.page--
      fetchList()
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '删除失败'))
    }
  }

  async function loadCustomerOptions() {
    const { data } = await getCustomerOptions()
    customerOptions.value = data || []
  }

  onMounted(() => {
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .crawler-config {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      border-radius: 12px;
      box-shadow: none !important;
    }

    .table-card {
      flex: 1;
      overflow: hidden;
      border: none !important;
      border-radius: 12px;
      box-shadow: none !important;

      :deep(.el-card__body) {
        display: flex;
        flex-direction: column;
        height: 100%;
        padding: 20px;
      }

      .table-header {
        display: flex;
        flex-shrink: 0;
        align-items: center;
        justify-content: flex-end; /* 标题已移除，操作按钮保持靠右 */
        margin-bottom: 16px;

        .header-actions {
          display: flex;
          gap: 12px;
        }
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        display: flex;
        flex-shrink: 0;
        justify-content: flex-end;
        margin-top: 16px;
      }
    }
  }
</style>
