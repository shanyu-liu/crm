// @ts-nocheck
/**
 * 合同必填完整性校验（服务端口径）：提交审批前按「字段编排必填 + 联动规则 + 条件显隐」核对，
 * 与录入表单（ContractBasicForm / DeliveryInfoForm）同一套配置，杜绝批量起拟等入口绕过表单必填后
 * 不完整的合同照样送审。
 *
 * 只依赖字典配置层（编排/定义/联动规则），不 import 合同模块，避免与 contract.ts 成环。
 */
import { mockFieldPlacements } from './dict/fieldPlacements'
import { mockDictDefinitions } from './dictionary'
import { mockLinkageRules } from './dictionaryLinkage'
import { applyLinkage } from '@/components/DynamicForm/linkageEngine'
import { dataKeyOf, resolvePlacementDefinition } from './dict/resolveDefinition'
import { conditionalHiddenCodes } from '@/config/contractRules'
// 纯常量模块（零 import），mock 引用不会成环
import { isNonSoeCategory } from '@/views/customer/archive/constants'

// 流程回写/只读派生项：表单内不可编辑，编排上即便标了必填也不参与校验
const READONLY_CODES = [
  'ownerName',
  'performanceBond',
  'customerParentName',
  'customerCategory',
  'marketDeptName',
  'grossProfitRate',
  'status',
  'archiveOriginal',
  'archiveScan'
]
// 紧密型「非国企单位信息」：取自客户档案只读带出，缺值时须先完善客户档案
const NON_SOE_CODES = [
  'establishDate',
  'taxClearanceStatus',
  'taxClearanceFiles',
  'taxClearanceReason',
  'soeProjectExperience',
  'soeProjectExample',
  'clientPartyAName'
]

const BASIC_LOC = { menu: 'contract', subPage: 'contract_detail', subModule: 'basic_info' }
const DELIVERY_LOC = {
  '支撑型/自营型': { menu: 'contract', subPage: 'contract_draft', subModule: 'delivery_support' },
  紧密型: { menu: 'contract', subPage: 'contract_draft', subModule: 'delivery_tight' }
}

// 必填但「空即合法选择」的字段：关联招投标项目选「无」存为 null（不关联），表单必填只要求做出选择，
// 存储上与「未选」无法区分，送审完整性不能把 null 判成缺项，否则选「无」的合同永远送不了审
const NONE_ALLOWED_CODES = ['biddingId']

const isBlank = (v) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

/** 某位置的生效字段（排除容器节点、停用项），附字段名称 */
function placementFields(loc) {
  return mockFieldPlacements
    .filter(
      (p) =>
        p.menu === loc.menu &&
        p.subPage === loc.subPage &&
        p.subModule === loc.subModule &&
        (p.nodeType || 'field') === 'field' &&
        p.status !== 0 &&
        p.visible !== 0
    )
    .map((p) => {
      const def = resolvePlacementDefinition(p, mockDictDefinitions)
      return {
        ...p,
        dataKey: dataKeyOf(def, p),
        dictName: def?.dictName || p.dictCode,
        dictStatus: def?.status ?? 1,
        enumCode: def?.enumCode || undefined
      }
    })
    .filter((p) => p.dictStatus !== 0)
}

/** 按联动规则求出某位置当前生效且必填、值为空的字段名称 */
function missingIn(loc, model, skipCodes) {
  const rules = mockLinkageRules.filter(
    (r) => r.menu === loc.menu && r.subPage === loc.subPage && r.subModule === loc.subModule
  )
  return applyLinkage(placementFields(loc), rules, model)
    .filter((f) => f.required && !skipCodes.includes(f.dataKey) && isBlank(model[f.dataKey]))
    .map((f) => f.dictName)
}

/**
 * 列出合同缺失的必填项（基本信息 + 交付信息），全齐返回空数组。
 * @param c 合同（须为读取时派生后的详情，紧密型非国企组已按客户档案覆盖）
 */
export function listContractMissingFields(c) {
  const basicModel = {
    ...c,
    // 表单里开始/结束日期是一个区间控件
    dateRange: c.effectiveDate && c.expiryDate ? [c.effectiveDate, c.expiryDate] : []
  }
  const basicSkip = [
    ...READONLY_CODES,
    ...NONE_ALLOWED_CODES,
    ...conditionalHiddenCodes(c.contractType, c.renewMode)
  ]
  const missing = missingIn(BASIC_LOC, basicModel, basicSkip)
  const deliveryLoc = DELIVERY_LOC[c.deliveryCategory]
  if (deliveryLoc) {
    const info = c.deliveryInfo || {}
    // 非国企组只对非国企客户出现：与 DeliveryInfoForm showNonSoe 共用同一判据 isNonSoeCategory，
    // 类别为空时两边都隐藏，不会判出用户看不到、补不了的缺项
    const showNonSoe = c.deliveryCategory === '紧密型' && isNonSoeCategory(c.customerCategory)
    const skip = showNonSoe ? [] : NON_SOE_CODES
    missing.push(...missingIn(deliveryLoc, info, skip).map((n) => `交付信息-${n}`))
  }
  return missing
}

/** 提交审批前的完整性守卫：缺项时一次列全，便于补齐 */
export function assertContractComplete(c) {
  const missing = listContractMissingFields(c)
  if (missing.length) {
    throw new Error(`合同信息不完整，请先补齐后再提交审批：${missing.join('、')}`)
  }
}
