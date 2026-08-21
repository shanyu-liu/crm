/**
 * 操作日志抽屉的全局单例状态
 *
 * 全站共用一个抽屉实例（挂在 App.vue 根层），页面只负责调 openHistory。
 * 取代各页面手写 historyVisible / historyId / openHistory 三件套。
 */

import { reactive } from 'vue'
import { getAuditEntityLabel } from '@/config/auditEntities'

interface AuditHistoryState {
  open: boolean
  entityType: string
  entityId: number | string | null
  /** 抽屉标题用的实体中文名 */
  entityLabel: string
}

// 模块级单例：多处 useAuditHistory() 拿到的是同一份状态
const state = reactive<AuditHistoryState>({
  open: false,
  entityType: '',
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
    state.entityType = entityType
    state.entityId = entityId
    state.entityLabel = getAuditEntityLabel(entityType)
    state.open = true
  }

  /** 关闭抽屉并清理，避免下次打开闪现上一条记录的日志 */
  function closeHistory() {
    state.open = false
    state.entityId = null
  }

  return { state, openHistory, closeHistory }
}
