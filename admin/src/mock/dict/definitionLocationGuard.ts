// @ts-nocheck
/**
 * 字段定义「所属位置」的服务端校验（从 mock/dictionary.ts 拆出，控制单文件行数）
 * 不反向 import dictionary.ts：定义数组由调用方按参数传入，避免成环；
 * fieldPlacements、resolveDefinition 均不依赖 dictionary.ts，引入无环
 */
import { mockFieldPlacements } from './fieldPlacements'
import { resolvePlacementDefinition } from './resolveDefinition'

/** 编排记录是否落在定义自身所属位置 */
export function isOwnLocation(p, def) {
  return p.menu === def.menu && p.subPage === def.subPage && p.subModule === def.subModule
}

/**
 * 运行时解析到本定义的编排记录（含降级解析到本定义的外部位置编排）
 * @param def 字段定义
 * @param defs 全部字段定义
 */
export function placementsUsing(def, defs) {
  return mockFieldPlacements.filter(
    (p) => p.dictCode === def.dictCode && resolvePlacementDefinition(p, defs) === def
  )
}

/**
 * 编辑定义时改所属位置的服务端校验：编排记录按「编码 + 位置」关联定义，改位置后原位置的编排
 * 会落到别的同编码定义上或变成未配置位置，故有编排在用时不允许改；新位置已有同编码定义也不允许
 * @param current 当前定义
 * @param data 本次提交的可编辑字段
 * @param defs 全部字段定义
 */
export function assertLocationChangeAllowed(current, data, defs) {
  // 直接调接口传空串时 ?? 不会回退，须显式拦截，避免把所属位置改成空
  const blank = ['menu', 'subPage', 'subModule'].some((k) => k in data && !data[k])
  if (blank) throw new Error('所属位置不能为空，请选择 菜单 / 子页面 / 子模块')
  const next = {
    menu: data.menu ?? current.menu,
    subPage: data.subPage ?? current.subPage,
    subModule: data.subModule ?? current.subModule
  }
  if (isOwnLocation(next, current)) return
  const duplicate = defs.some(
    (d) => d !== current && d.dictCode === current.dictCode && isOwnLocation(d, next)
  )
  if (duplicate) throw new Error('所选位置已有同编码的字段定义，请检查')
  // 新位置上已有同编码编排时，移过去会让它们精确匹配并悄悄改绑到本定义
  const occupied = mockFieldPlacements.some(
    (p) => p.dictCode === current.dictCode && isOwnLocation(p, next)
  )
  if (occupied) throw new Error('所选位置已有同编码字段的编排，请先移除该位置的编排')
  const inUse = placementsUsing(current, defs)
  if (inUse.length) {
    throw new Error(`该字段已被 ${inUse.length} 处编排使用，不可修改所属位置，请先移除编排`)
  }
}
