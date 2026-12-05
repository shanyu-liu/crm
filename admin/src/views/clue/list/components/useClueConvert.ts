/**
 * 线索转商机组合式：统一列表页与详情抽屉的转商机逻辑，避免两处重复。
 * 转商机为提交审批，审批通过后才生成商机；提交前统一填写完整商机字段并关联客户单位。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { convertClueToOpportunity, getClueDetail, type Clue } from '@/api/clue'
import { checkOpportunityDuplicate } from '@/api/opportunity'

/**
 * @param onSuccess 转化成功后的回调（如刷新列表/详情）
 */
export function useClueConvert(onSuccess: () => void) {
  // 完整商机表单弹窗可见性与目标线索
  const dialogVisible = ref(false)
  const targetClue = ref<Clue | null>(null)
  // 正在读取详情准备转化的线索 id（列表按 id 隔离 loading，避免整列按钮同时转圈）
  const convertingId = ref<number | null>(null)
  // 是否有转化准备中（派生态，供详情抽屉单实体按钮使用）
  const converting = computed(() => convertingId.value != null)
  // 补选弹窗提交中的 loading（跟随真实异步，供弹窗按钮态使用并防重复提交）
  const confirming = ref(false)

  /** 转商机入口：读取线索详情后统一打开完整商机字段表单 */
  async function handleConvert(clue: Clue) {
    if (convertingId.value != null) return
    targetClue.value = clue
    convertingId.value = clue.id
    try {
      const { data } = await getClueDetail(clue.id)
      targetClue.value = data
    } catch (error: any) {
      ElMessage.error(error?.message || '读取线索详情失败')
      return
    } finally {
      convertingId.value = null
    }
    dialogVisible.value = true
  }

  /** 完整商机表单确认：提交客户单位及全部商机字段（重入守卫防重复提交） */
  async function confirmConvert(payload: Record<string, any>) {
    if (!targetClue.value || confirming.value) return
    confirming.value = true
    try {
      const { data: duplicates } = await checkOpportunityDuplicate({
        customerId: payload.customerId ?? null,
        contactName: String(payload.contactName || '')
      })
      if (duplicates?.length) {
        const details = duplicates
          .map(
            (item) =>
              `「${item.name || item.code || '-'}」：${item.ownerName || '公海池'}（${item.deptName || '未分配部门'}）`
          )
          .join('\n')
        await ElMessageBox.confirm(
          `检测到相同所属客户和联系人姓名的商机：\n${details}\n\n当前已有上述人员在跟进，是否继续转商机？继续后仍需领导审批通过才会生成商机。`,
          '商机重复提示',
          { type: 'warning', confirmButtonText: '继续转商机', cancelButtonText: '取消' }
        )
      }
      await convertClueToOpportunity(targetClue.value.id, payload)
      ElMessage.success('已提交转商机审批')
      dialogVisible.value = false
      onSuccess()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '转商机失败')
      }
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
