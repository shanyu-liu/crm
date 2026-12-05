// 证照到期提醒规则接口层：按证照类型（字典 licenseType）配置提前提醒天数
import request from '@/utils/http'

/** 提醒方式：inherit 沿用上级（仅二级及以下）/ remind 提前 N 天提醒 / off 不提醒 */
export type LicenseExpiryMode = 'inherit' | 'remind' | 'off'

/** 规则树节点：一个证照类型一行，层级与字典一致 */
export interface LicenseExpiryRuleNode {
  /** 证照类型字典项 id（规则按 id 存储，改名、改编码不影响） */
  itemId: number
  itemCode: string
  itemName: string
  /** 「一级/二级」完整名称 */
  pathName: string
  /** 是否一级类型（一级不能沿用上级） */
  isTop: boolean
  /** 字典项状态：1 启用 / 0 停用 */
  status: number
  mode: LicenseExpiryMode
  /** 提前天数，仅 mode=remind 时有值 */
  advanceDays: number | null
  /** 生效天数：沿用上级解析后的结果，null 表示不提醒 */
  effectiveDays: number | null
  children?: LicenseExpiryRuleNode[]
}

/** 保存时每行提交的规则 */
export interface LicenseExpiryRuleInput {
  itemId: number
  mode: LicenseExpiryMode
  advanceDays: number | null
}

/**
 * 获取证照到期提醒规则树
 * GET /admin/crm/credit/license-expiry-rule
 */
export function getLicenseExpiryRules() {
  return request.get<LicenseExpiryRuleNode[]>({ url: '/admin/crm/credit/license-expiry-rule' })
}

/**
 * 整表保存证照到期提醒规则
 * PUT /admin/crm/credit/license-expiry-rule
 * @param rules 全部证照类型的规则
 */
export function saveLicenseExpiryRules(rules: LicenseExpiryRuleInput[]) {
  return request.put({ url: '/admin/crm/credit/license-expiry-rule', data: { rules } })
}
