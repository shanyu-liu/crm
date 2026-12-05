/**
 * 操作日志抽屉的全局单例状态
 *
 * 全站共用一个抽屉实例（挂在 App.vue 根层），页面只负责调 openHistory。
 * 取代各页面手写 historyVisible / historyId / openHistory 三件套。
 */

import { reactive } from 'vue'
import {
  getAuditEntityLabel,
  getAuditGroupLabel,
  getAuditGroupMembers
} from '@/config/auditEntities'

interface AuditHistoryState {
  open: boolean
  /**
   * 本次要查的实体类型列表。单实体是长度 1 的数组，实体组为各成员。
   * 抽屉按此列表逐个取日志后合流，长度 > 1 时每条日志标注来源。
   */
  entityTypes: string[]
  entityId: number | string | null
  /** 抽屉标题用的中文名（单实体为实体名，实体组为组名） */
  entityLabel: string
}

// 模块级单例：多处 useAuditHistory() 拿到的是同一份状态
const state = reactive<AuditHistoryState>({
  open: false,
  entityTypes: [],
  entityId: null,
  entityLabel: ''
})

export function useAuditHistory() {
  /**
   * 打开操作日志抽屉
   * @param entityType 实体类型，须已在 src/config/auditEntities.ts 登记
   * @param entityId 业务记录 ID
   */
  function openHistory(entityType: string, entityId: number | string) {
    // entityType 未登记的情况由构建期守卫（scripts/check-audit-entries.ts 校验 5）拦下，
    // 此处不再做运行期校验。前提是 entityType 全部以静态字面量传入；
    // 若将来出现 :entity-type 动态绑定，静态扫描将失效，需另加运行期兜底。
    state.entityTypes = [entityType]
    state.entityId = entityId
    state.entityLabel = getAuditEntityLabel(entityType)
    state.open = true
  }

  /**
   * 打开实体组的合并操作日志抽屉
   *
   * 组内各成员的 entityId 必须同源（见 AUDIT_ENTITY_GROUPS 注释），故只收一个 id。
   * @param groupKey 组键，须已在 src/config/auditEntities.ts 的 AUDIT_ENTITY_GROUPS 登记
   * @param entityId 业务记录 ID
   */
  function openGroupHistory(groupKey: string, entityId: number | string) {
    const members = getAuditGroupMembers(groupKey)
    // 组未登记时不打开：members 为空会让抽屉一条都查不到，静默空抽屉比不响应更难排查。
    // 组键同样以静态字面量传入，未登记的情况由守卫校验 11 在构建期拦下
    if (!members.length) return
    // 必须拷贝：members 是 AUDIT_ENTITY_GROUPS 里的原数组，直接存进 reactive 状态后
    // 任何对 state.entityTypes 的原地修改（push/sort）都会经代理写穿到配置常量本身
    state.entityTypes = [...members]
    state.entityId = entityId
    state.entityLabel = getAuditGroupLabel(groupKey)
    state.open = true
  }

  /** 关闭抽屉并清理，避免下次打开闪现上一条记录的日志 */
  function closeHistory() {
    state.open = false
    state.entityId = null
  }

  return { state, openHistory, openGroupHistory, closeHistory }
}
