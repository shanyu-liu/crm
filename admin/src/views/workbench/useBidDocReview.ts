import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getDocReviewList, type BidDocReview } from '@/api/bidDocument'
import type { ApprovalTask } from '@/api/approvalCenter'
import { fetchAllPages } from '@/utils/http/pagination'

/**
 * 工作台内打开标书审核处理表单：按审核记录 id 取带派生字段（激活节点/审核人）的完整记录
 * 审批页签与日历页签共用；onOpened 供调用方关闭审批单抽屉，避免两层抽屉叠放
 */
export function useBidDocReview(onOpened?: () => void) {
  const reviewOpen = ref(false)
  const reviewRecord = ref<BidDocReview | null>(null)

  async function openReview(task: ApprovalTask) {
    try {
      const list = await fetchAllPages((p) =>
        getDocReviewList({ biddingId: task.bizTarget?.id, ...p })
      )
      const record = list.find((r) => String(r.id) === String(task.sourceId))
      if (!record) {
        ElMessage.error('标书审核记录不存在')
        return
      }
      reviewRecord.value = record
      onOpened?.()
      reviewOpen.value = true
    } catch (error: any) {
      ElMessage.error(error?.message || '标书审核记录加载失败')
    }
  }

  return { reviewOpen, reviewRecord, openReview }
}
