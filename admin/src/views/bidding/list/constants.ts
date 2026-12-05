// 招投标项目状态集中常量：单字段 status（十一值），供列表/详情/编辑表单统一引用
// 状态语义（流转顺序）：
//   待审核 → 已立项 → 编标中 → 标书审核中 → 标书定稿 → 已投标
//   →（开标后）已中标 / 未中标 / 已流标 / 已废标；项目作废可从任意流程态手动进入
// 「未中标」=我方落标，「已流标」=招标方流标，两者拆分为独立状态
// 「已合并」不占状态值，由独立布尔字段 merged 承载

import {
  BUSINESS_TYPE,
  TIGHT_BUSINESS_TYPE
} from '@/views/contract/draft/components/deliveryOptions'

export type BiddingStatus =
  | '待审核'
  | '已立项'
  | '编标中'
  | '标书审核中'
  | '标书定稿'
  | '已投标'
  | '已中标'
  | '未中标'
  | '已流标'
  | '已废标'
  | '项目作废'

/** 状态下拉选项（筛选、编辑表单共用） */
export const STATUS_OPTIONS: { label: BiddingStatus; value: BiddingStatus }[] = [
  { label: '待审核', value: '待审核' },
  { label: '已立项', value: '已立项' },
  { label: '编标中', value: '编标中' },
  { label: '标书审核中', value: '标书审核中' },
  { label: '标书定稿', value: '标书定稿' },
  { label: '已投标', value: '已投标' },
  { label: '已中标', value: '已中标' },
  { label: '未中标', value: '未中标' },
  { label: '已流标', value: '已流标' },
  { label: '已废标', value: '已废标' },
  { label: '项目作废', value: '项目作废' }
]

type TagType = 'info' | 'primary' | 'warning' | 'success' | 'danger'

/** 状态标签色值映射 */
export const statusTagMap: Record<string, { label: string; tagType: TagType }> = {
  待审核: { label: '待审核', tagType: 'info' },
  已立项: { label: '已立项', tagType: 'primary' },
  编标中: { label: '编标中', tagType: 'primary' },
  标书审核中: { label: '标书审核中', tagType: 'warning' },
  标书定稿: { label: '标书定稿', tagType: 'warning' },
  已投标: { label: '已投标', tagType: 'warning' },
  已中标: { label: '已中标', tagType: 'success' },
  未中标: { label: '未中标', tagType: 'danger' },
  已流标: { label: '已流标', tagType: 'info' },
  已废标: { label: '已废标', tagType: 'danger' },
  项目作废: { label: '项目作废', tagType: 'info' }
}

/** 已进入投标及之后阶段（关键字段冻结、可登记开标结果） */
export const SUBMITTED_STATUSES: BiddingStatus[] = [
  '已投标',
  '已中标',
  '未中标',
  '已流标',
  '已废标'
]

/**
 * 随「上传招标文件」一并填写的项目字段：时间信息取自招标文件本身，
 * 故新建/编辑基本信息表单不录入，统一在上传招标文件时填写并回写项目。
 * 开标时间不在此列：只在基本信息里录入/完善（快捷创建不经上传招标文件也要能填）
 */
export const UPLOAD_OWNED_CODES = ['bidDeadline', 'announceTime'] as const

/** 基本信息只读系统/派生值：仅详情态展示，新建/编辑表单屏掉 */
export const BASIC_DERIVED_CODES = ['code', 'ownerDeptName', 'ownerCode']

/**
 * 立项基本信息录入表单（BiddingInfoEdit）屏掉的字段：派生值、原合同编号（反查派生）、
 * 中标合同（合同侧反写）、随招标文件填写的时间。立项审批回显（BiddingApplyForm）按发起表单
 * 同口径回显，共用这一份，保证审批人看到的字段集合与申请人填写时一致
 */
export const BASIC_FORM_HIDDEN_CODES: string[] = [
  ...BASIC_DERIVED_CODES,
  'originalContractCode',
  'winContractId',
  'winContractCode',
  ...UPLOAD_OWNED_CODES
]

/** 开标结果终态：只能经开标结果登记(ResultForm)进入，基本信息编辑不可直接选 */
export const RESULT_STATUSES: BiddingStatus[] = ['已中标', '未中标', '已流标', '已废标']

/**
 * 标书审核派生态：由该项目下标书审核记录的进展自动决定，人工不可直接指定
 * - 存在在途轮次（待审核/审核中）→ 标书审核中
 * - 无在途轮次但有通过轮次 → 标书定稿
 * 服务端在读取时按标书审核数据重算，手动改也会被下次读取覆盖，故从可选项里摘掉
 */
export const DOC_REVIEW_DERIVED_STATUSES: BiddingStatus[] = ['标书审核中', '标书定稿']

/** 流程态：基本信息编辑可切换的状态（不含结果终态与标书审核派生态） */
export const PROCESS_STATUS_OPTIONS = STATUS_OPTIONS.filter(
  (s) => !RESULT_STATUSES.includes(s.value) && !DOC_REVIEW_DERIVED_STATUSES.includes(s.value)
)

/**
 * 处于标书审核派生态时，允许手动切换到的目标状态
 *
 * 派生态只能往「派生区间之外」走——留在区间内的任何选择都会被下次读取按审核数据重算覆盖，
 * 属于幻影操作。区间外的目标一旦落库，派生逻辑就不再介入，是单向出口。
 *
 * - 标书定稿 → 已投标：标书已定稿，递交投标文件是正常下一步（进入已投标后关键字段冻结）
 * - 标书定稿 / 标书审核中 → 项目作废：作废是可从任意流程态进入的分支终态
 * - 标书审核中不给「已投标」：标书还没定稿就投标不成立，须先让审核走完
 */
export const DERIVED_STATUS_EXITS: Record<string, BiddingStatus[]> = {
  标书审核中: ['项目作废'],
  标书定稿: ['已投标', '项目作废']
}

/**
 * 按当前状态取「调整状态」可选项
 * @param current 项目当前状态（可能是标书审核派生态）
 * @returns 可选目标状态列表
 */
export function getAdjustableStatusOptions(
  current: string | undefined
): { label: BiddingStatus; value: BiddingStatus }[] {
  const exits = DERIVED_STATUS_EXITS[current || '']
  if (exits) return STATUS_OPTIONS.filter((s) => exits.includes(s.value))
  return PROCESS_STATUS_OPTIONS
}

/** 项目状态（立项审批）五值：与 mock biddingInitApproval 的 INIT_APPROVAL_STATUSES 同源口径 */
export const INIT_APPROVAL_STATUS_OPTIONS = ['待提交', '已提交', '审批中', '审批通过', '已驳回']

/** 项目状态标签色值映射 */
export const initApprovalTagMap: Record<string, { label: string; tagType: TagType }> = {
  待提交: { label: '待提交', tagType: 'info' },
  已提交: { label: '已提交', tagType: 'primary' },
  审批中: { label: '审批中', tagType: 'warning' },
  审批通过: { label: '审批通过', tagType: 'success' },
  已驳回: { label: '已驳回', tagType: 'danger' }
}

/** 立项审批在途：锁定项目信息（不可编辑、不可调整状态） */
export const INIT_LOCKED_STATUSES = ['已提交', '审批中']

/** 可（重新）提交立项审批：草稿与已驳回 */
export const INIT_SUBMITTABLE_STATUSES = ['待提交', '已驳回']

/** 立项审批是否已通过（存量无字段视为已通过，与服务端口径一致） */
export function isInitApproved(approvalStatus: string | undefined) {
  return !approvalStatus || approvalStatus === '审批通过'
}

/** 项目类型下拉，覆盖合同交付的支撑型/自营型和紧密型业务类型 */
export const PROJECT_TYPE_OPTIONS = [...BUSINESS_TYPE, ...TIGHT_BUSINESS_TYPE]

/**
 * 标的性质：新标 / 续标
 *
 * 续标 = 原合同到期后客户重新走招标程序、我方再次参与竞争，必须挂上原合同作为凭据。
 * 客户直接续签（不重新招标）走合同侧的续签/顺延，不在招投标模块立项。
 * 此前投过但未中标、如今重新投同一个标算「新标」——手上没有在手业绩，本质是二次获客。
 */
export const BID_TYPE_NEW = '新标'
export const BID_TYPE_RENEWAL = '续标'

/** 标的性质下拉（立项表单、列表筛选共用） */
export const BID_TYPE_OPTIONS = [BID_TYPE_NEW, BID_TYPE_RENEWAL]

/**
 * 创建方式：常规创建走立项审批（从待审核起步）；快捷创建跳过立项审批、创建即为已中标。
 * 与 mock bidding.ts 的 CREATE_MODE_* 同口径
 */
export const CREATE_MODE_NORMAL = '常规创建'
export const CREATE_MODE_QUICK = '快捷创建'

/** 创建方式下拉（列表筛选用） */
export const CREATE_MODE_OPTIONS = [CREATE_MODE_NORMAL, CREATE_MODE_QUICK]

/** 快捷创建的投标结果固定值，不允许在创建表单中切换。 */
export const QUICK_BID_RESULT = '已中标' as const
