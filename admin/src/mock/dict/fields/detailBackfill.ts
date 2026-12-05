import type { DictFieldType } from '../../../api/dictionary'
import { loc } from '../placementCatalog'

/**
 * 详情位置字段定义补齐：以下字段在 fieldPlacements.ts 中已编排，但字段定义表里没有任何同编码定义，
 * 「页面字段编排」画布与属性面板只能用英文 dictCode 兜底显示，且 defId 为空导致属性无法保存。
 * 每条定义都带所在位置，按「dictCode + 完整位置」精确命中；业务详情页取编排自带的 title，渲染不受影响。
 * 类型对齐 api/*.ts 声明与录入端真实控件；聚合表中必须排在末尾（见 dictionary.ts 注释）。
 */
const creditBasic = loc('bidding', 'bidding_credit', 'credit_basic_detail')
const creditLicense = loc('bidding', 'bidding_credit', 'credit_license_detail')
const materialDetail = loc('bidding', 'bidding_material', 'material_detail')
const customerDemand = loc('customer', 'customer_detail', 'demand_info')
const biddingResult = loc('bidding', 'bidding_detail', 'result')
const resultAttribution = loc('bidding', 'bidding_detail', 'result_attribution')
const clueDetail = loc('clue', 'clue_list', 'clue_detail')
const timestamp = '2026-11-20 09:00:00'

function def(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  dictName: string,
  fieldType: DictFieldType
) {
  return {
    id,
    ...location,
    dictCode,
    dictName,
    fieldType,
    status: 1,
    createTime: timestamp,
    updateTime: timestamp
  }
}

export const detailBackfillFields = [
  // 企业资信库 / 投标主体详情
  def(2700, creditBasic, 'createTime', '创建时间', 'datetime'),
  def(2701, creditBasic, 'updateTime', '更新时间', 'datetime'),

  // 企业资信库 / 证照详情
  def(2702, creditLicense, 'subjectCode', '归属主体编号', 'text'),
  def(2703, creditLicense, 'uploader', '上传人', 'text'),
  def(2704, creditLicense, 'createTime', '创建时间', 'datetime'),
  def(2705, creditLicense, 'updater', '最后更新人', 'text'),
  def(2706, creditLicense, 'updateTime', '更新时间', 'datetime'),

  // 标书材料库 / 材料详情
  def(2707, materialDetail, 'categoryName', '所属分类', 'text'),
  def(2708, materialDetail, 'fileFormat', '文件格式', 'text'),
  def(2709, materialDetail, 'fileSize', '文件大小(KB)', 'number'),
  def(2710, materialDetail, 'uploader', '上传人', 'text'),
  def(2711, materialDetail, 'uploadTime', '上传时间', 'datetime'),

  // 客户详情 / 客户需求信息（录入端均为多行文本）
  def(2712, customerDemand, 'hrServiceDemand', '人力资源服务业务需求', 'textarea'),
  def(2713, customerDemand, 'budgetInfo', '资金预算情况', 'textarea'),
  def(2714, customerDemand, 'competitionInfo', '竞争情况', 'textarea'),
  def(2715, customerDemand, 'cooperationInfo', '合作情况', 'textarea'),

  // 招投标详情 / 开标结果（金额单位万元；附件类在页面均有 #detail 插槽，类型只影响编排画布预览）
  def(2716, biddingResult, 'winSection', '中标标段', 'text'),
  def(2717, biddingResult, 'projectStartTime', '项目开始时间', 'date'),
  def(2718, biddingResult, 'projectEndTime', '项目结束时间', 'date'),
  def(2719, biddingResult, 'ourQuote', '我司投标报价', 'amount'),
  def(2720, biddingResult, 'winRank', '我司排名', 'text'),
  def(2721, biddingResult, 'score', '我司得分', 'text'),
  def(2722, biddingResult, 'winnerUnit', '中标单位', 'text'),
  def(2723, biddingResult, 'winAmount', '中标金额', 'amount'),
  def(2724, biddingResult, 'actualWinAmount', '实际中标金额', 'amount'),
  def(2725, biddingResult, 'openSummaryAttachments', '开标一览表', 'file'),
  def(2726, biddingResult, 'resultAttachments', '附件', 'file'),
  // 公示链接为自由填写的多条文本，公示附件另存 publishAttachments，由页面插槽合并展示
  def(2727, biddingResult, 'publishLinks', '公示链接/附件', 'text'),
  def(2728, biddingResult, 'recordTime', '创建时间', 'datetime'),
  // 记录属性名沿用 updateTime，编码带位置前缀以与「更新时间」区分。
  {
    ...def(2729, biddingResult, 'biddingResultUpdateTime', '最后更新时间', 'datetime'),
    dataKey: 'updateTime'
  },
  def(2730, biddingResult, 'resultRemark', '结果说明', 'textarea'),

  // 招投标详情 / 未中标·废标归因（录入端：归因类型多选组，原因与建议多行文本）
  def(2731, resultAttribution, 'attrTypes', '归因类型', 'checkbox'),
  def(2732, resultAttribution, 'attrReason', '详细原因', 'textarea'),
  def(2733, resultAttribution, 'attrSuggestion', '改进建议', 'textarea'),

  // 线索列表 / 线索详情（sourceRef、convertedOpportunity 为插槽派生的展示字段）
  def(2734, clueDetail, 'customerUnitCode', '客户单位编号', 'text'),
  def(2735, clueDetail, 'sourceRef', '关联合同/项目', 'text'),
  def(2736, clueDetail, 'validStatus', '有效性', 'select'),
  def(2737, clueDetail, 'creatorCode', '创建人工号', 'text'),
  def(2738, clueDetail, 'createTime', '创建时间', 'datetime'),
  def(2739, clueDetail, 'updateTime', '更新时间', 'datetime'),
  def(2740, clueDetail, 'convertedOpportunity', '关联商机', 'text')
]
