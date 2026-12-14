/**
 * 字典项「是否被引用」的通用计数（3.5.8.8 被引用字典项保护）
 *
 * 口径：找出取值来自该字典的全部字段定义，按定义的所属位置确定字段所在的业务实体，
 * 再读该实体的业务记录，记录上该字段的值等于字典项编码（或名称）即算一次引用。
 *
 * 只读：业务记录经各模块已登记的操作日志基线 records() 取得（auditBaseline 零业务依赖），
 * 本文件不 import 任何业务模块，也不改写记录，不会引入循环依赖或 TDZ。
 */
import { getBaselineSpec } from '../auditBaseline'

/** 参与计数所需的字段定义最小结构（全量字段定义的子集） */
export interface UsageFieldDef {
  menu?: string
  subPage?: string
  subModule?: string
  dataKey?: string
  dictCode?: string
  enumCode?: string
  optionSource?: string
}

/** 参与计数所需的字典项最小结构 */
export interface UsageDictItem {
  id: number
  itemCode?: string | number
  itemName?: string
}

type UsageRecord = Record<string, unknown>

/**
 * 位置 → 实体：键为 `menu/subPage/subModule`，或 `menu/subPage/*` 表示该子页面下全部子模块。
 * 只登记记录上真实存储字段值的位置；列表派生列（如转化状态）记录上没有存值，计数天然为 0
 */
const LOCATION_ENTITY: Record<string, string> = {
  'customer/customer_detail/basic_info': 'customer',
  'customer/customer_detail/non_soe_info': 'customer',
  'customer/customer_detail/demand_info': 'customer',
  'customer/customer_list/*': 'customer',
  'customer/customer_detail/rel_hierarchy': 'customer',
  'customer/customer_detail/key_person': 'customerKeyPerson',
  'customer/customer_detail/rel_keyperson': 'customerKeyPerson',
  'customer/customer_detail/business_unit_form': 'customerBusinessUnit',
  'customer/customer_detail/rel_business_unit': 'customerBusinessUnit',
  'customer/visit_record/visit_basic': 'visit',
  'customer/visit_record/list_column': 'visit',
  'customer/customer_detail/rel_clue': 'clue',
  // 线索跟进存在独立的跟进记录上，不在线索主记录上，须先于 clue/* 命中
  'clue/clue_list/clue_follow': 'clueFollow',
  'clue/*': 'clue',
  'customer/customer_detail/rel_opportunity': 'opportunity',
  'opportunity/*': 'opportunity',
  'bidding/bidding_assign/*': 'opportunity',
  'customer/customer_detail/rel_bidding': 'bidding',
  'bidding/bidding_list/*': 'bidding',
  'bidding/bidding_detail/basic_info': 'bidding',
  'bidding/bidding_fee/fee_form': 'biddingFee',
  'bidding/bidding_fee/fee_extra': 'biddingFee',
  'bidding/bidding_fee/fee_bond': 'biddingFee',
  'bidding/bidding_fee/fee_list_column': 'biddingFee',
  'bidding/bidding_doc_review/review_handle': 'bidDocReview',
  'bidding/bidding_doc_review/review_list_column': 'bidDocReview',
  'customer/customer_detail/rel_contract': 'contract',
  'contract/contract_list/*': 'contract',
  'contract/contract_detail/basic_info': 'contract',
  'contract/contract_draft/*': 'contract',
  'contract/contract_blank_draft_approval/*': 'blankDraftApproval',
  'organization/org_department/*': 'department',
  'organization/org_user/*': 'user',
  'permission/perm_menu/*': 'menu',
  'permission/perm_role/*': 'role',
  'system_config/sys_crawler/*': 'crawlerPlatform',
  'system_config/sys_contract_subject/*': 'contractSubject',
  'system_config/sys_bidding_unit_subject/*': 'biddingUnitSubject',
  'system_config/sys_bidding_assign_receiver/*': 'biddingAssignReceiver',
  'system_config/sys_clue_view_scope/*': 'clueViewScope',
  'system_config/sys_opportunity_view_scope/*': 'opportunityViewScope'
}

/** 交付信息两个位置的字段存在合同记录的 deliveryInfo 子对象里 */
const NESTED_KEY_BY_SUBPAGE: Record<string, string> = { contract_draft: 'deliveryInfo' }

/** 定义所在位置对应的业务实体；未登记的位置（全景统计、子表列等）不参与计数 */
export function entityOfLocation(def: UsageFieldDef): string | undefined {
  return (
    LOCATION_ENTITY[`${def.menu}/${def.subPage}/${def.subModule}`] ||
    LOCATION_ENTITY[`${def.menu}/${def.subPage}/*`] ||
    LOCATION_ENTITY[`${def.menu}/*`]
  )
}

/** 记录上该字段的取值，统一摊平为字符串数组（多选、级联路径都按逐个值比对） */
function valuesOf(record: UsageRecord, def: UsageFieldDef): string[] {
  const nested = def.subPage ? NESTED_KEY_BY_SUBPAGE[def.subPage] : undefined
  const nestedValue = nested ? record[nested] : undefined
  const host =
    nested === undefined
      ? record
      : nestedValue && typeof nestedValue === 'object'
        ? (nestedValue as UsageRecord)
        : undefined
  const key = def.dataKey || def.dictCode
  const raw = key ? host?.[key] : undefined
  const list: unknown[] = Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return list.filter((v) => v !== null && v !== undefined && v !== '').map((v) => String(v))
}

/**
 * 统计某字典键下各字典项被业务记录引用的条数
 * @param dictKey 字典键（字段配了枚举字典取 enumCode，否则取自身 dictCode）
 * @param defs 全部字段定义
 * @param items 该字典键下的字典项
 * @returns 字典项 id → 引用条数；同一实体的同一条记录多个字段都用到只算一条
 */
export function countDictKeyUsage(
  dictKey: string,
  defs: UsageFieldDef[],
  items: UsageDictItem[]
): Map<number, number> {
  const usage = new Map<number, Set<string>>()
  const fields = defs.filter(
    (d) => (d.enumCode || d.dictCode) === dictKey && d.optionSource !== 'business'
  )
  const recordsCache = new Map<string, UsageRecord[]>()
  for (const def of fields) {
    const entity = entityOfLocation(def)
    if (!entity) continue
    const spec = getBaselineSpec(entity)
    if (!recordsCache.has(entity)) recordsCache.set(entity, spec?.records?.() || [])
    for (const record of recordsCache.get(entity) ?? []) {
      const values = valuesOf(record, def)
      if (!values.length) continue
      // 去重键优先用记录自身 id：审计 entityId 可能是上级主键（如跟进取 clueId），会把多条记录并成一条
      const ownId = record.id ?? spec?.id?.(record)
      const recordKey = `${entity}:${String(ownId)}`
      for (const item of items) {
        const hit = [item.itemCode, item.itemName].some(
          (v) => v !== null && v !== undefined && values.includes(String(v))
        )
        if (!hit) continue
        const set = usage.get(item.id) ?? new Set<string>()
        set.add(recordKey)
        usage.set(item.id, set)
      }
    }
  }
  return new Map([...usage].map(([id, set]) => [id, set.size]))
}
