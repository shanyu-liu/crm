import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  updateDictDefinitionStatus,
  deleteDictDefinition,
  type DictFieldPosition
} from '@/api/dictionary'

/** 位置级操作完成后的副作用回调，由调用页提供（各自的取数与导航刷新时机不同） */
export interface DictPositionActionHooks {
  /** 重取字段聚合列表 */
  refreshList: () => void
  /** 重取字典下拉选项（删除位置会影响可选字典） */
  refreshDictOptions: () => void
  /** 重取左侧导航（位置计数随删除变化） */
  refreshNav: () => void
}

/**
 * 字段「位置级」操作：一处位置对应一条底层定义，故启停/删除都直接作用于该定义。
 * 按用户定调，不提供整字段批量停用——同一字段在不同页面的启停需求本就不同。
 *
 * 抽成 composable 而非留在页面里：这三个动作被编辑抽屉内的位置矩阵触发，
 * 页面只负责转发，逻辑本身与页面其余状态无耦合。
 */
export function useDictPositionActions(hooks: DictPositionActionHooks) {
  const router = useRouter()

  /** 停用/启用单处位置，不影响该字段的其他位置 */
  async function togglePosition(position: DictFieldPosition) {
    const next = position.status === 1 ? 0 : 1
    try {
      await updateDictDefinitionStatus(position.definitionId, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      hooks.refreshList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  /** 删除单处位置：删掉该位置对应的底层定义，字段在其他位置仍保留 */
  async function deletePosition(position: DictFieldPosition) {
    const label = [position.menuName, position.subPageName, position.subModuleName].filter(Boolean).join(' / ')
    try {
      await ElMessageBox.confirm(
        `确定删除「${label}」处的该字段吗？将同时清理该位置的编排记录；被其他编排、联动规则引用或已有业务数据的字段不可删除，只能停用`,
        '提示',
        { type: 'warning' }
      )
      await deleteDictDefinition(position.definitionId)
      ElMessage.success('删除成功')
      hooks.refreshList()
      hooks.refreshDictOptions()
      hooks.refreshNav()
    } catch (error: any) {
      // 取消不算失败：ElMessageBox 的 reject 值是 'cancel' / 'close'
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 跳字段编排页并带上三级位置编码直接预选 */
  function goLayout(position: DictFieldPosition) {
    router.push({
      name: 'DictFieldLayout',
      query: { menu: position.menu, subPage: position.subPage, subModule: position.subModule }
    })
  }

  return { togglePosition, deletePosition, goLayout }
}
