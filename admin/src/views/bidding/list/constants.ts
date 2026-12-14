// 招投标项目状态集中常量，供列表/详情/编辑表单统一引用。项目只有两类状态：
// - 项目状态（立项审批）approvalStatus：待提交/已提交/审批中/审批通过/已驳回；作废由布尔 voided 表示，显示「项目作废」
// - 投标结果 bidResult：已中标/未中标/已流标/已废标，未出结果为空（由开标结果条目派生）
// 「未中标」=我方落标，「已流标」=招标方流标；「已合并」由独立布尔字段 merged 承载

import {
  BUSINESS_TYPE,
  TIGHT_BUSINESS_TYPE
} from '@/views/contract/draft/components/deliveryOptions'

/** 投标结果四值（未出结果为空串） */
export type BidResult = '已中标' | '未中标' | '已流标' | '已废标'

type TagType = 'info' | 'primary' | 'warning' | 'success' | 'danger'

/** 投标结果标签色值映射（开标结果条目的结果状态同口径） */
export const statusTagMap: Record<string, { label: string; tagType: TagType }> = {
  已中标: { label: '已中标', tagType: 'success' },
  未中标: { label: '未中标', tagType: 'danger' },
  已流标: { label: '已流标', tagType: 'info' },
  已废标: { label: '已废标', tagType: 'danger' }
}

/** 作废时项目状态列显示的文案与色值 */
export const VOIDED_STATUS_LABEL = '项目作废'
export const voidedTag = { label: VOIDED_STATUS_LABEL, tagType: 'info' as TagType }

/**
 * 随「上传招标文件」一并填写的项目字段：时间信息取自招标文件本身，
 * 故新建/编辑基本信息表单不录入，统一在上传招标文件时填写并回写项目。
 * 开标时间不在此列：只在基本信息里录入/完善（快捷创建不经上传招标文件也要能填）
 */
export const UPLOAD_OWNED_CODES = ['bidDeadline', 'announceTime'] as const

/**
 * 基本信息只读系统/派生值：仅详情态展示，新建/编辑表单屏掉。
 * 立项通过时间按立项申请单读取时派生，同样不可录入
 */
export const BASIC_DERIVED_CODES = ['code', 'ownerDeptName', 'ownerCode', 'initApprovedTime']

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

/** 投标结果四值：只能经开标结果登记(ResultForm)写入，基本信息编辑不可直接选 */
export const RESULT_STATUSES: BidResult[] = ['已中标', '未中标', '已流标', '已废标']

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

/** 立项审批在途：锁定项目信息（不可编辑、不可作废） */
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
 * 续标 = 原合同到期后客户重新走招标程序、我方再次参与竞争，必须关联原合同作为凭据。
 * 客户直接续签（不重新招标）走合同侧的续签/顺延，不在招投标模块立项。
 * 此前投过但未中标、如今重新投同一个标算「新标」——手上没有在手业绩，本质是二次获客。
 */
export const BID_TYPE_NEW = '新标'
export const BID_TYPE_RENEWAL = '续标'

/** 标的性质下拉（立项表单、列表筛选共用） */
export const BID_TYPE_OPTIONS = [BID_TYPE_NEW, BID_TYPE_RENEWAL]

/**
 * 创建方式：常规创建走立项审批（从待提交起步）；快捷创建跳过立项审批、创建即为已中标。
 * 与 mock bidding.ts 的 CREATE_MODE_* 同口径
 */
export const CREATE_MODE_NORMAL = '常规创建'
export const CREATE_MODE_QUICK = '快捷创建'

/** 创建方式下拉（列表筛选用） */
export const CREATE_MODE_OPTIONS = [CREATE_MODE_NORMAL, CREATE_MODE_QUICK]

/** 快捷创建的投标结果固定值，不允许在创建表单中切换。 */
export const QUICK_BID_RESULT = '已中标' as const
