<!-- 认领冲突处理页面：手动添加冲突商机、冲突列表、裁决 -->
<template>
  <div class="opportunity-conflict">
    <ElCard shadow="never" class="table-card">
      <template #header><span class="card-title">认领冲突处理</span></template>

      <!-- 操作栏 -->
      <div class="table-header">
        <ElButton type="primary" :icon="Plus" class="annot-oppo-conflict-action-add" @click="addVisible = true">添加冲突商机</ElButton>
      </div>

      <!-- 冲突列表 -->
      <div class="table-container">
        <ElTable
          v-loading="loading"
          class="annot-oppo-conflict-field-list"
          :data="conflictList"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无待处理冲突"
        >
          <ElTableColumn
            prop="primaryOpportunityName"
            label="主商机"
            min-width="220"
            show-overflow-tooltip
          />
          <ElTableColumn label="涉及商机" min-width="240" show-overflow-tooltip>
            <template #default="{ row }">
              {{ (row as AssignConflict).opportunities.map((o) => o.opportunityName).join('、') }}
            </template>
          </ElTableColumn>
          <ElTableColumn prop="claimants" label="涉及负责人" min-width="160" show-overflow-tooltip />
          <ElTableColumn prop="conflictTime" label="冲突时间" width="180" align="center" />
          <ElTableColumn label="操作" width="190" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" class="annot-oppo-conflict-action-resolve" @click="handleResolve(row as AssignConflict)"
                >裁决</ElButton
              >
              <ElButton
                link
                type="primary"
                class="annot-oppo-conflict-action-history"
                @click="openHistory((row as AssignConflict).primaryOpportunityId)"
                >操作日志</ElButton
              >
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
    </ElCard>

    <!-- 添加冲突弹窗 -->
    <AddConflictDialog v-model:open="addVisible" @success="loadConflicts" />

    <!-- 裁决弹窗 -->
    <ResolveConflictDialog
      v-model:open="resolveVisible"
      :conflict="currentConflict"
      :user-options="userOptions"
      @success="loadConflicts"
    />

    <!-- 操作日志抽屉（查看冲突对应商机的操作日志） -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="opportunity"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { getAssignConflictList, type AssignConflict } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import AddConflictDialog from './components/AddConflictDialog.vue'
  import ResolveConflictDialog from './components/ResolveConflictDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'OpportunityConflict' })

  interface UserOption {
    id: number
    name: string
  }

  const loading = ref(false)
  const conflictList = ref<AssignConflict[]>([])
  const userOptions = ref<UserOption[]>([])

  const addVisible = ref(false)
  const resolveVisible = ref(false)
  const currentConflict = ref<AssignConflict | null>(null)

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  /** 打开冲突对应商机的操作日志 */
  function openHistory(opportunityId: number) {
    historyId.value = opportunityId
    historyVisible.value = true
  }

  /** 加载市场人员选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载冲突列表 */
  async function loadConflicts() {
    loading.value = true
    try {
      const { data } = await getAssignConflictList()
      conflictList.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取冲突列表失败')
    } finally {
      loading.value = false
    }
  }

  /** 打开裁决弹窗 */
  function handleResolve(row: AssignConflict) {
    currentConflict.value = row
    resolveVisible.value = true
  }

  onMounted(() => {
    loadUsers()
    loadConflicts()
  })
</script>

<style lang="scss" scoped>
  .opportunity-conflict {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      .card-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        display: flex;
        gap: 12px;
        margin-bottom: 16px;
        flex-shrink: 0;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }
    }
  }
</style>
