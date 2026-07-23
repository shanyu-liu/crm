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
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增平台配置</ElButton>
      </div>
      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="list"
          border
          stripe
          height="100%"
          empty-text="暂无平台配置"
        >
          <ElTableColumn prop="name" label="平台名称" min-width="180" show-overflow-tooltip />
          <ElTableColumn prop="url" label="平台URL" min-width="200" show-overflow-tooltip />
          <ElTableColumn prop="keywords" label="抓取关键词" min-width="180" show-overflow-tooltip />
          <ElTableColumn label="抓取频率" width="100" align="center">
            <template #default="{ row }">{{ FREQUENCY_MAP[row.frequency] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="crawlTime" label="抓取时间" width="100" align="center" />
          <ElTableColumn prop="account" label="登录账号" min-width="130" show-overflow-tooltip />
          <ElTableColumn label="登录密码" width="100" align="center">
            <template #default>****</template>
          </ElTableColumn>
          <ElTableColumn label="状态" width="90" align="center">
            <template #default="{ row }">
              <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
                {{ row.status === 1 ? '启用' : '停用' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="updateTime" label="更新时间" width="170" align="center" />
          <ElTableColumn label="操作" width="250" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleEdit(row as CrawlerPlatform)"
                >编辑</ElButton
              >
              <ElButton link type="primary" @click="handleToggleStatus(row as CrawlerPlatform)">
                {{ row.status === 1 ? '停用' : '启用' }}
              </ElButton>
              <ElButton link type="primary" @click="openHistory(row as CrawlerPlatform)"
                >操作日志</ElButton
              >
              <ElButton link type="danger" @click="handleDelete(row as CrawlerPlatform)"
                >删除</ElButton
              >
            </template>
          </ElTableColumn>
        </ElTable>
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
  import { Plus, Search, RefreshLeft } from '@element-plus/icons-vue'
  import {
    getCrawlerPlatformList,
    updateCrawlerPlatformStatus,
    deleteCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'
  import PlatformFormDialog from './components/PlatformFormDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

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

  const loading = ref(false)
  const list = ref<CrawlerPlatform[]>([])
  const filter = reactive<{ name: string; status: number | '' }>({ name: '', status: '' })
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  // 弹窗状态
  const dialogVisible = ref(false)
  const editingPlatform = ref<CrawlerPlatform | null>(null)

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

  onMounted(fetchList)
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
