<!-- 回收站页签（仅管理员）：展示已删除材料，支持恢复到正式库或彻底删除 -->
<template>
  <div class="recycle-bin-tab">
    <!-- 工具栏：名称搜索 -->
    <div class="tab-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="输入材料名称搜索"
        clearable
        class="toolbar-search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <ElButton :icon="Search" @click="handleSearch" />
        </template>
      </ElInput>
    </div>

    <!-- 回收站表格：列表列走配置驱动,categoryName兜底走引擎,操作走#actions -->
    <div class="table-container">
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="recycle_bin_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="160"
        empty-text="回收站为空"
      >
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleRestore(row as BiddingMaterial)"
            >恢复</ElButton
          >
          <ElButton link type="danger" @click="handlePurge(row as BiddingMaterial)"
            >彻底删除</ElButton
          >
        </template>
      </DynamicTable>
    </div>

    <!-- 分页 -->
    <div class="pagination-container">
      <ElPagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchList"
        @current-change="fetchList"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getRecycleList,
    restoreMaterial,
    purgeMaterial,
    type BiddingMaterial
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'MaterialRecycleBinTab' })

  const emit = defineEmits<{
    /** 恢复材料后通知父组件刷新正式库 */
    (e: 'changed'): void
  }>()

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')

  /** 拉取回收站列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getRecycleList({
        name: filterName.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取回收站列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  /** 恢复材料到正式库 */
  async function handleRestore(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(`确定恢复材料"${row.name}"吗？`, '恢复材料', { type: 'info' })
      await restoreMaterial(row.id)
      ElMessage.success('已恢复')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '恢复失败')
    }
  }

  /** 彻底删除（不可恢复） */
  async function handlePurge(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(
        `确定彻底删除材料"${row.name}"吗？此操作不可恢复。`,
        '彻底删除',
        { type: 'warning', confirmButtonText: '彻底删除', confirmButtonClass: 'el-button--danger' }
      )
      await purgeMaterial(row.id)
      ElMessage.success('已彻底删除')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .recycle-bin-tab {
    height: 100%;
    display: flex;
    flex-direction: column;

    .tab-toolbar {
      flex-shrink: 0;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 12px;

      .toolbar-search {
        width: 260px;
      }
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      flex-shrink: 0;
    }
  }
</style>

