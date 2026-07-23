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

      <!-- 交付项目明细 -->
      <ElTable
        :data="list"
        border
        stripe
        size="small"
        empty-text="暂无关联交付项目"
        style="width: 100%"
      >
        <ElTableColumn prop="name" label="项目名称" min-width="200" show-overflow-tooltip />
        <ElTableColumn prop="contractName" label="所属合同" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.contractName }}</span>
            <span class="contract-code">（{{ row.contractCode }}）</span>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="deliveryCategory" label="交付类别" width="120" align="center" />
        <ElTableColumn prop="amount" label="合同金额(万元)" width="120" align="right">
          <template #default="{ row }">{{ row.amount?.toLocaleString() ?? '-' }}</template>
        </ElTableColumn>
        <ElTableColumn prop="managerName" label="交付负责人" width="100" />
        <ElTableColumn prop="status" label="项目状态" width="90" align="center">
          <template #default="{ row }">
            <ElTag
              :type="projectStatusTagMap[row.status] || 'info'"
              size="small"
              disable-transitions
            >
              {{ row.status }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="起止时间" width="180" align="center">
          <template #default="{ row }">{{ row.startDate }} ~ {{ row.endDate }}</template>
        </ElTableColumn>
        <ElTableColumn prop="progress" label="进度" width="140">
          <template #default="{ row }">
            <ElProgress :percentage="row.progress" :stroke-width="6" />
          </template>
        </ElTableColumn>
      </ElTable>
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
