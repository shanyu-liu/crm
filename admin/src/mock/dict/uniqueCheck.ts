// @ts-nocheck
/**
 * 字段唯一性服务端查重（通用方案 B）
 * 字典页「校验」Tab 开启唯一性后，业务写入函数在新增/编辑提交时调本函数，
 * 对已有数据查重，与开关说明「跨历史数据的查重在提交时进行」一致。
 * 只依赖字典定义与编排数据，不 import 任何业务模块；业务模块传入自己的记录数组。
 */
import { mockFieldPlacements } from './fieldPlacements'
import { mockDictDefinitions } from '../dictionary'
import { dataKeyOf, resolvePlacementDefinition } from './resolveDefinition'

/** 位置字段运行时解析到的定义：与 getFieldsByPlacementMock 同口径（精确位置优先，降级首个同编码） */
function resolveDef(p) {
  return resolvePlacementDefinition(p, mockDictDefinitions)
}

/**
 * 取某表单位置当前编排的全部字段数据键（含管理员在字段编排里新增的自定义字段）
 * 供编辑接口做「只收表单字段」白名单（通用方案 D）；停用的编排节点不算
 * @param location { menu, subPage, subModule }
 * @returns {Set<string>} 数据键集合
 */
export function getPlacementDataKeys(location) {
  const { menu, subPage, subModule } = location
  const keys = new Set()
  mockFieldPlacements
    .filter(
      (p) =>
        (p.nodeType || 'field') === 'field' &&
        p.status !== 0 &&
        p.menu === menu &&
        p.subPage === subPage &&
        p.subModule === subModule
    )
    .forEach((p) => {
      const key = dataKeyOf(resolveDef(p), p)
      if (key) keys.add(key)
    })
  return keys
}

/** 归一化比较值：去首尾空格，空值视为未填不参与查重 */
function normalize(v) {
  if (v === null || v === undefined) return ''
  return String(v).trim()
}

/**
 * 校验某位置开启唯一性的字段在已有数据中不重复，重复时抛错
 * @param location { menu, subPage, subModule } 表单所在位置
 * @param data 本次提交后的完整记录
 * @param records 同类已有记录
 * @param excludeId 编辑时排除自身
 */
export function assertUniqueFields(location, data, records, excludeId = null) {
  const { menu, subPage, subModule } = location
  mockFieldPlacements
    .filter(
      (p) =>
        (p.nodeType || 'field') === 'field' &&
        p.status !== 0 &&
        p.menu === menu &&
        p.subPage === subPage &&
        p.subModule === subModule
    )
    .forEach((p) => {
      const def = resolveDef(p)
      if (!def?.validation?.unique || def.status === 0) return
      // 记录按数据键存值：编码带实体前缀后与记录属性名不再相同
      const key = dataKeyOf(def, p)
      const value = normalize(data?.[key])
      if (!value) return
      const dup = (records || []).some((r) => r.id !== excludeId && normalize(r[key]) === value)
      if (dup) throw new Error(`「${def.dictName}」值「${value}」已存在，不允许重复`)
    })
}
