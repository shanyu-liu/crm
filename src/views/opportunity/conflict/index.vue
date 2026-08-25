<!-- 认领冲突处理页面：手动添加冲突商机、冲突列表、裁决 -->
<template>
  <div class="opportunity-conflict">
    <ElCard shadow="never" class="table-card">
      <template #header><span class="card-title">认领冲突处理</span></template>

      <!-- 操作栏 -->
      <div class="table-header">
        <ElButton type="primary" :icon="Plus" class="annot-oppo-conflict-action-add" @click="addVisible = true">添加冲突商机</ElButton>
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <!-- 冲突列表：列由「认领冲突处理/列表列」编排决定；涉及商机为数组拼接派生列走插槽 -->
      <div class="table-container">
        <DynamicTable
          class="annot-oppo-conflict-field-list"
          menu="opportunity"
          sub-page="opportunity_conflict"
          sub-module="list_column"
          :data="conflictList"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待处理冲突"
          :action-width="190"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 涉及商机：opportunities 数组 → 名称拼接 -->
          <template #col:opportunities="{ row }">
            {{ (row as AssignConflict).opportunities.map((o) => o.opportunityName).join('、') }}
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton
              link
              type="primary"
              class="annot-oppo-conflict-action-resolve"
              @click="handleResolve(row as AssignConflict)"
              >裁决</ElButton
            >
            <AuditLogButton
              class="annot-oppo-conflict-action-history"
              entity-type="opportunity"
              :entity-id="(row as AssignConflict).primaryOpportunityId"
            />
          </template>
        </DynamicTable>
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

  </div>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import { getAssignConflictList, type AssignConflict } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import AddConflictDialog from './components/AddConflictDialog.vue'
  import ResolveConflictDialog from './components/ResolveConflictDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useExcelExport } from '@/composables/useExcelExport'

  defineOptions({ name: 'OpportunityConflict' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('opportunity-conflict')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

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

  // 导出列定义：覆盖冲突实体全部字段，涉及商机数组拼接为名称串，状态转中文
  const exportColumns = [
    { prop: 'code', label: '冲突编号' },
    { prop: 'primaryOpportunityName', label: '主商机' },
    {
      prop: 'opportunities',
      label: '涉及商机',
      formatter: (v: unknown) =>
        Array.isArray(v) ? v.map((o) => o.opportunityName).join('、') : '-'
    },
    { prop: 'claimants', label: '涉及负责人' },
    { prop: 'conflictTime', label: '冲突时间' },
    // 冲突状态：1 待处理 / 2 已裁决
    { prop: 'status', label: '状态', formatter: (v: unknown) => (v === 2 ? '已裁决' : '待处理') }
  ]

  // 导出：冲突列表接口直接返回数组，无分页参数
  const { exporting, handleExport } = useExcelExport<AssignConflict>({
    fetchAll: async () => {
      const { data } = await getAssignConflictList()
      return data || []
    },
    columns: exportColumns,
    fileName: '认领冲突处理'
  })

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
