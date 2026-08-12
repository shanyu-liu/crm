<!-- 关键人关联交付项目弹窗：展示某关键人关联的交付项目汇总与明细列表 -->
<template>
  <ElDialog
    v-model="visible"
    :title="dialogTitle"
    width="960px"
    append-to-body
    @closed="handleClosed"
  >
    <div v-loading="loading" class="delivery-project-dialog">
      <!-- 汇总数据 -->
      <div class="summary-bar">
        <div class="summary-item">
          <ElStatistic title="项目总数" :value="summary.total" />
        </div>
        <div class="summary-item">
          <ElStatistic title="合同总金额" :value="summary.totalAmount" :precision="2" suffix="万元" />
        </div>
        <div class="summary-item">
          <ElStatistic title="进行中" :value="summary.inProgress" />
        </div>
        <div class="summary-item">
          <ElStatistic title="已完成" :value="summary.completed" />
        </div>
      </div>

      <!-- 交付项目明细：列表列走配置驱动，合同名/状态色/起止时间/进度走插槽逃生舱 -->
      <DynamicTable
        menu="customer"
        sub-page="customer_detail"
        sub-module="delivery_project_column"
        :data="list as unknown as Record<string, unknown>[]"
        size="small"
        empty-text="暂无关联交付项目"
      >
        <template #col:contractName="{ row }">
          <span>{{ row.contractName }}</span>
          <span class="contract-code">（{{ row.contractCode }}）</span>
        </template>
        <template #col:status="{ row }">
          <ElTag
            :type="projectStatusTagMap[row.status] || 'info'"
            size="small"
            disable-transitions
          >
            {{ row.status }}
          </ElTag>
        </template>
        <template #col:dateRange="{ row }">{{ row.startDate }} ~ {{ row.endDate }}</template>
        <template #col:progress="{ row }">
          <ElProgress :percentage="row.progress" :stroke-width="6" />
        </template>
      </DynamicTable>
    </div>
    <template #footer>
      <ElButton @click="visible = false">关闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getKeyPersonDeliveryProjects,
    projectStatusTagMap,
    type DeliveryProject,
    type DeliveryProjectSummary
  } from '@/api/customerKeyPerson'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'DeliveryProjectDialog' })

  const props = defineProps<{
    open: boolean
    keyPersonId: number | null
    keyPersonName: string
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const visible = ref(false)
  const loading = ref(false)
  // 请求序号：仅接受最新一次请求结果，防护人员切换 + 同人重复打开两种乱序场景
  let requestSeq = 0
  const list = ref<DeliveryProject[]>([])
  const summary = ref<DeliveryProjectSummary>({
    total: 0,
    totalAmount: 0,
    inProgress: 0,
    completed: 0
  })

  // 弹窗标题带上关键人姓名，便于区分当前查看对象
  const dialogTitle = computed(() =>
    props.keyPersonName ? `${props.keyPersonName} - 关联交付项目` : '关联交付项目'
  )

  /** 加载指定关键人的关联交付项目 */
  async function fetchProjects(id: number) {
    const seq = ++requestSeq
    loading.value = true
    try {
      const { data } = await getKeyPersonDeliveryProjects(id)
      // 非最新请求的响应一律丢弃，避免过期数据覆盖
      if (seq !== requestSeq) return
      list.value = data?.list || []
      summary.value = data?.summary || { total: 0, totalAmount: 0, inProgress: 0, completed: 0 }
    } catch (error: any) {
      if (seq === requestSeq) ElMessage.error(error.message || '获取交付项目失败')
    } finally {
      // 仅最新请求负责收起加载态，避免过期请求提前关闭
      if (seq === requestSeq) loading.value = false
    }
  }

  // 仅在弹窗打开且有目标关键人时请求，避免空跑
  watch(
    () => [props.open, props.keyPersonId] as const,
    ([openVal, id]) => {
      visible.value = openVal
      if (openVal && id) fetchProjects(id)
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 关闭动画结束后清空数据，避免下次打开闪烁旧数据 */
  function handleClosed() {
    list.value = []
    summary.value = { total: 0, totalAmount: 0, inProgress: 0, completed: 0 }
  }
</script>

<style lang="scss" scoped>
  .delivery-project-dialog {
    // 汇总区：四项横向平铺，灰底分隔
    .summary-bar {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1px;
      margin-bottom: 16px;
      overflow: hidden;
      background: var(--el-fill-color-lighter);
      border-radius: 8px;

      .summary-item {
        padding: 16px 20px;
        background: var(--el-bg-color);
      }
    }

    // 合同编号弱化展示
    .contract-code {
      color: var(--el-text-color-secondary);
    }
  }
</style>
