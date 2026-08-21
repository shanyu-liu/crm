/**
 * 线索转商机组合式：统一列表页与详情抽屉的转商机逻辑，避免两处重复。
 * 交互分两支：线索已关联客户单位 → 二次确认后直接转；未关联 → 打开补选弹窗选客户单位后再转。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { convertClueToOpportunity, type Clue } from '@/api/clue'

/**
 * @param onSuccess 转化成功后的回调（如刷新列表/详情）
 */
export function useClueConvert(onSuccess: () => void) {
  // 补选弹窗可见性与目标线索
  const dialogVisible = ref(false)
  const targetClue = ref<Clue | null>(null)
  // 正在直接转化的线索 id（列表按 id 隔离 loading，避免整列按钮同时转圈）
  const convertingId = ref<number | null>(null)
  // 是否有直接转化进行中（派生态，供详情抽屉单实体按钮使用）
  const converting = computed(() => convertingId.value != null)
  // 补选弹窗提交中的 loading（跟随真实异步，供弹窗按钮态使用并防重复提交）
  const confirming = ref(false)

  /** 转商机入口：有客户单位直接转，无客户单位打开补选弹窗 */
  async function handleConvert(clue: Clue) {
    if (clue.customerId != null) {
      await directConvert(clue)
    } else {
      targetClue.value = clue
      dialogVisible.value = true
    }
  }

  /** 已关联客户单位：二次确认后直接转化（重入守卫防重复提交） */
  async function directConvert(clue: Clue) {
    if (convertingId.value != null) return
    try {
      await ElMessageBox.confirm(
        `确定将线索「${clue.customerName}」转为商机吗？转化后可在商机模块继续跟进。`,
        '转商机',
        { type: 'warning' }
      )
      convertingId.value = clue.id
      await convertClueToOpportunity(clue.id)
      ElMessage.success('已转为商机')
      onSuccess()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '转商机失败')
      }
    } finally {
      convertingId.value = null
    }
  }

  /** 补选弹窗确认：带补选的客户单位转化（重入守卫防重复提交） */
  async function confirmConvert(payload: { customerId: number; customerUnitName: string }) {
    if (!targetClue.value || confirming.value) return
    confirming.value = true
    try {
      await convertClueToOpportunity(targetClue.value.id, payload)
      ElMessage.success('已转为商机')
      dialogVisible.value = false
      onSuccess()
    } catch (error: any) {
      ElMessage.error(error.message || '转商机失败')
    } finally {
      confirming.value = false
    }
  }

  return {
    dialogVisible,
    targetClue,
    convertingId,
    converting,
    confirming,
    handleConvert,
    confirmConvert
  }
}
