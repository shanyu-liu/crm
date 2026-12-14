// @ts-nocheck
/**
 * 字段定义「是否必填」同步到所属位置的编排记录（从 mock/dictionary.ts 拆出，控制单文件行数）
 * 必填是位置层属性，运行时按编排记录的 required 生效；编辑字段定义改「是否必填」时，
 * 把新值同步到该定义所属位置上精确命中本定义的字段编排，使定义里的修改在业务表单起作用。
 * 只在定义的必填值真的变化时同步，之后仍可在编排里按位置单独调整；
 * 其他位置借用本定义的编排、列表列编排不受影响。
 */
import { recordUpdate } from '../auditLog'
import { nowDateTime } from '@/utils/dataprocess/format'
import { isOwnLocation, placementsUsing } from './definitionLocationGuard'

/**
 * 定义必填值变化后同步到所属位置的字段编排
 * @param def 已落库的字段定义（须为定义数组中的当前对象）
 * @param beforeRequired 修改前的必填值
 * @param defs 全部字段定义
 * @returns 实际同步的编排条数
 */
export function syncRequiredToOwnPlacements(def, beforeRequired, defs) {
  const next = Number(def.required ?? 0)
  // 只接受 0/1，且值未变化时不动编排，保留编排里按位置单独调整过的必填
  if (next !== 0 && next !== 1) return 0
  if (Number(beforeRequired ?? 0) === next) return 0
  const targets = placementsUsing(def, defs).filter(
    (p) => (p.nodeType || 'field') === 'field' && isOwnLocation(p, def)
  )
  let synced = 0
  targets.forEach((p) => {
    if (Number(p.required ?? 0) === next) return
    const before = { ...p }
    p.required = next
    p.updateTime = nowDateTime()
    recordUpdate(
      'dictFieldPlacement',
      p.id,
      `${p.menuName}/${p.subPageName}/${p.subModuleName}`,
      before,
      { required: next },
      { summary: `随字段定义「${def.dictName}」同步是否必填` }
    )
    synced++
  })
  return synced
}
