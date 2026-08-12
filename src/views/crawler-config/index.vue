<!-- 爬虫配置页面：多平台自助配置，支持自定义 URL、关键词、抓取频率的增删改查 -->
<template>
  <div class="crawler-config">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :inline="true" class="filter-form">
        <ElFormItem label="平台名称">
          <ElInput
            v-model="filter.name"
            placeholder="按平台名称搜索"
            clearable
            :prefix-icon="Search"
            @input="handleFilterInput"
          />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect
            v-model="filter.status"
            placeholder="全部状态"
            clearable
            style="width: 140px"
            @change="handleSearch"
          >
            <ElOption label="启用" :value="1" />
            <ElOption label="停用" :value="0" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">查询</ElButton>
          <ElButton :icon="RefreshLeft" @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 列表 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <span class="card-title">爬虫平台配置</span>
        <div class="header-actions">
          <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增平台配置</ElButton>
        </div>
      </div>
      <div class="table-container">
        <DynamicTable
          menu="system_config"
          sub-page="sys_crawler"
          sub-module="crawler_list"
          :data="list"
          :data-loading="loading"
          :tag-maps="crawlerTagMaps"
          :action-width="300"
          height="100%"
          empty-text="暂无平台配置"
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
            <ElButton link type="primary" @click="handleEdit(row as CrawlerPlatform)">编辑</ElButton>
            <ElButton link type="primary" @click="handleToggleStatus(row as CrawlerPlatform)">
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton link type="primary" @click="openHistory(row as CrawlerPlatform)"
              >操作日志</ElButton
            >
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

    <!-- 新增/编辑弹窗 -->
    <PlatformFormDialog
      v-model:open="dialogVisible"
      :edit-data="editingPlatform"
      @success="fetchList"
    />

    <!-- 详情抽屉 -->
    <PlatformDetailDrawer v-model:open="detailVisible" :detail="detailPlatform" />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="crawlerPlatform"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, RefreshLeft, Document } from '@element-plus/icons-vue'
  import {
    getCrawlerPlatformList,
    updateCrawlerPlatformStatus,
    deleteCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'
  import { useCrawlerExport } from './exportConfig'
  import PlatformFormDialog from './components/PlatformFormDialog.vue'
  import PlatformDetailDrawer from './components/PlatformDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'CrawlerConfig' })

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  /** 打开某平台配置的操作日志 */
  function openHistory(row: CrawlerPlatform) {
    historyId.value = row.id
    historyVisible.value = true
  }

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
  const filter = reactive<{ name: string; status: number | '' }>({ name: '', status: '' })
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  // 弹窗状态
  const dialogVisible = ref(false)
  const editingPlatform = ref<CrawlerPlatform | null>(null)

  // 详情抽屉状态
  const detailVisible = ref(false)
  const detailPlatform = ref<CrawlerPlatform | null>(null)

  /** 打开某平台配置的详情抽屉 */
  function handleViewDetail(row: CrawlerPlatform) {
    detailPlatform.value = row
    detailVisible.value = true
  }

  /** 加载平台配置列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCrawlerPlatformList({
        name: filter.name || undefined,
        status: filter.status === '' ? undefined : filter.status,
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
    const { data } = await getCrawlerPlatformList({
      name: filter.name || undefined,
      status: filter.status === '' ? undefined : filter.status,
      page: 1,
      pageSize: 99999
    })
    return data?.list || []
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 名称筛选防抖
  const handleFilterInput = useDebounceFn(handleSearch, 300)

  function handleReset() {
    filter.name = ''
    filter.status = ''
    pagination.page = 1
    fetchList()
  }

  function handleAdd() {
    editingPlatform.value = null
    dialogVisible.value = true
  }

  function handleEdit(row: CrawlerPlatform) {
    editingPlatform.value = row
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

      .filter-form {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 0;
      }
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
