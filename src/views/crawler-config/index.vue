<!-- 爬虫配置页面：多平台自助配置，支持自定义 URL、关键词、抓取频率的增删改查 -->
<template>
  <div class="crawler-config">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="平台编号">
          <ElInput v-model="filter.code" placeholder="按平台编号搜索" clearable />
        </ElFormItem>
        <ElFormItem label="平台名称">
          <ElInput
            v-model="filter.name"
            placeholder="按平台名称搜索"
            clearable
            @input="handleFilterInput"
          />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="filter.status" placeholder="全部状态" clearable @change="handleSearch">
            <ElOption label="启用" :value="1" />
            <ElOption label="停用" :value="0" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="登录账号">
          <ElInput v-model="filter.account" placeholder="按登录账号搜索" clearable />
        </ElFormItem>
        <ElFormItem label="抓取关键词">
          <ElInput v-model="filter.keywords" placeholder="按关键词搜索" clearable />
        </ElFormItem>
        <ElFormItem label="抓取频率">
          <ElSelect v-model="filter.frequency" placeholder="全部" clearable>
            <ElOption label="每天" value="daily" />
            <ElOption label="每周" value="weekly" />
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
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 列表 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <span class="card-title">爬虫平台配置</span>
        <div class="header-actions">
          <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增平台配置</ElButton>
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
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
          <!-- 抓取频率：枚举映射为中文 -->
          <template #col:frequency="{ row }">{{ FREQUENCY_MAP[row.frequency] || '-' }}</template>
          <!-- 抓取时间：多时间点拼接 -->
          <template #col:crawlTimes="{ row }">{{ formatCrawlTimes(row.crawlTimes) }}</template>
          <!-- 登录密码：脱敏展示 -->
          <template #col:password>****</template>
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as CrawlerPlatform)"
              >详情</ElButton
            >
            <ElButton link type="primary" @click="handleToggleStatus(row as CrawlerPlatform)">
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <AuditLogButton entity-type="crawlerPlatform" :entity-id="(row as CrawlerPlatform).id" />
            <ElButton link type="danger" @click="handleDelete(row as CrawlerPlatform)">删除</ElButton>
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

    <!-- 详情抽屉（含基本信息就地编辑） -->
    <PlatformDetailDrawer
      v-model:open="detailVisible"
      :detail="detailPlatform"
      @refresh="fetchList"
    />

  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import {
    getCrawlerPlatformList,
    updateCrawlerPlatformStatus,
    deleteCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useCrawlerExport } from './exportConfig'
  import PlatformFormDialog from './components/PlatformFormDialog.vue'
  import PlatformDetailDrawer from './components/PlatformDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'CrawlerConfig' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('crawler-config')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))


  // 抓取频率枚举映射
  const FREQUENCY_MAP: Record<string, string> = { daily: '每天', weekly: '每周' }

  // 列表 tag 列配色：状态启用/停用（沿用页面既有绿色/灰色规则，注入 DynamicTable）
  const crawlerTagMaps = {
    status: {
      '1': { tagType: 'success' as const, label: '启用' },
      '0': { tagType: 'info' as const, label: '停用' }
    }
  }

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
    } catch (error: any) {
      ElMessage.error(error.message || '获取平台配置失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：配置驱动主体列(跟随「系统配置/爬虫平台信息」编排),按当前筛选拉全量
  const { exporting, handleExport, loadExportColumns } = useCrawlerExport(async () => {
    const { data } = await getCrawlerPlatformList({ ...buildQuery(), page: 1, pageSize: 99999 })
    return data?.list || []
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 名称筛选防抖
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
    try {
      await updateCrawlerPlatformStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDelete(row: CrawlerPlatform) {
    try {
      await ElMessageBox.confirm(
        `确定删除平台配置"${row.name}"吗？删除后该平台定时抓取停止，已抓取的待审核商机保留。`,
        '提示',
        { type: 'warning' }
      )
      await deleteCrawlerPlatform(row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (list.value.length === 1 && pagination.page > 1) pagination.page--
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(() => {
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .crawler-config {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;

        .card-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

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
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
      }
    }
  }
</style>
