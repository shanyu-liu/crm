/**
 * 费用抄送人（交付 / 市场）选择：履约保证金延期申请与保证金超期反馈共用。
 * 人员清单取组织管理中的在职人员；默认带入招投标项目的交付负责人、市场负责人
 * （市场负责人按人员编号带入；没有编号的历史项按姓名匹配，仅在姓名唯一时带入）。
 */
import { ref } from 'vue'
import { FEE_EXTENSION_CC_ROLES, type FeeExtensionCcRecipients } from '@/api/biddingFee'
import { getBiddingDetail } from '@/api/bidding'
import { getUserList } from '@/api/organization'
import { fetchAllPages } from '@/utils/http/pagination'
import {
  createPersonLookup,
  getDeliveryOwnerIds,
  getMarketOwnerRefs,
  resolveMarketOwnerId
} from '@/utils/biddingOwners'

/** 抄送人选择状态与加载逻辑 */
export function useFeeCcRecipients() {
  const ccRecipients = ref<FeeExtensionCcRecipients>({ delivery: [], market: [] })
  const ccUserOptions = ref<Array<{ id: number; name: string; code?: string }>>([])
  const ccLoading = ref(false)
  const ccLoadError = ref(false)

  /** 打开窗口时清空上一次的选择与加载状态 */
  function resetCc() {
    ccRecipients.value = { delivery: [], market: [] }
    ccUserOptions.value = []
    ccLoading.value = false
    ccLoadError.value = false
  }

  /**
   * 拉取人员清单并按项目负责人带入默认值
   * @param biddingId 所属招投标项目；为空时只拉人员清单，不带默认值
   * @param isCancelled 返回 true 时丢弃结果（窗口已关闭或已切换费用）
   */
  async function loadCcOptions(biddingId: number | null | undefined, isCancelled: () => boolean) {
    ccLoading.value = true
    try {
      const [users, project] = await Promise.all([
        fetchAllPages((p) => getUserList({ status: 1, ...p })),
        biddingId
          ? getBiddingDetail(biddingId).then(
              ({ data }) => data,
              () => null
            )
          : Promise.resolve(null)
      ])
      if (isCancelled()) return
      ccUserOptions.value = users
      if (!project) return
      const deliveryIds = new Set(getDeliveryOwnerIds(project))
      ccRecipients.value.delivery = ccUserOptions.value
        .filter((user) => deliveryIds.has(user.id))
        .map((user) => user.id)
      // 市场负责人：有编号且仍在职的按编号带入；无编号的历史项仅姓名在在职清单中唯一时带入
      const activeLookup = createPersonLookup(ccUserOptions.value)
      const activeIds = new Set(ccUserOptions.value.map((user) => user.id))
      const marketIds = getMarketOwnerRefs(project, activeLookup)
        .map((ref) => resolveMarketOwnerId(ref, activeLookup.uniqueIdOf))
        .filter((id): id is number => id != null && activeIds.has(id))
      ccRecipients.value.market = [...new Set(marketIds)]
    } catch {
      if (!isCancelled()) ccLoadError.value = true
    } finally {
      if (!isCancelled()) ccLoading.value = false
    }
  }

  /** 第一个还没选抄送人的角色；都已选择时返回 undefined */
  function findMissingCcRole() {
    return FEE_EXTENSION_CC_ROLES.find(({ key }) => !ccRecipients.value[key].length)
  }

  return {
    ccRecipients,
    ccUserOptions,
    ccLoading,
    ccLoadError,
    resetCc,
    loadCcOptions,
    findMissingCcRole
  }
}
