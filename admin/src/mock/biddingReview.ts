// @ts-nocheck
/**
 * 开标质疑 + 投标复盘 Mock 数据
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
// 作废项目写入守卫：走零依赖叶子模块，不直接 import bidding.ts（否则反转求值顺序撞 TDZ）
import {
  assertBiddingWritable,
  canAccessBiddingData,
  assertBiddingDataAccess,
  getBiddingOwner,
  registerBiddingHandlerResolver,
  VOID_BIDDING_IDS
} from './biddingEditGuard'
import { currentUser } from './currentUser'
// 作废注册表与状态派生：零 import 叶子
import {
  registerVoidTarget,
  deriveVoidState,
  mockVoidApplies,
  allocVoidApplyId,
  VOID_APPROVER
} from './data/biddingVoid.store'
import {
  addReminderMock,
  completeReminderBySourceMock,
  voidReminderBySourceTodoMock,
  registerReminderScanner
} from './reminder'
import { getUserNameByIdMock, isUserActiveMock, uniqueUserIdByName } from './organization'
// 按人员判定按钮权限（超管放行、只认启用角色），与接口守卫 apiPerms 同一判定；access 不反向 import 业务模块，不成环
import { personHasPerm } from './permission/access'

// 注册投标复盘审计字段中文名
registerEntityFields('biddingReview', {
  biddingName: '关联招投标项目',
  name: '复盘名称',
  reviewType: '复盘类型',
  owner: '负责人',
  creatorName: '创建人',
  createTime: '创建时间',
  startDate: '开始日期',
  actualEndDate: '实际完成日期',
  projectSummary: '项目总结',
  coreReason: '核心原因',
  advantage: '优势',
  weakness: '不足',
  experience: '经验总结',
  remark: '备注',
  // 复盘编辑表单可改字段（标签同 ReviewForm）
  reviewer: '评审人',
  reviewComment: '评审意见',
  attachments: '复盘附件',
  // 开标质疑与复盘同挂 biddingReview 实体，质疑侧审核人/状态/附件与复盘同名键语义不同，
  // 故质疑日志经 challengeLogView 换成 challenge* 键再出行，避免标签串成复盘的
  content: '质疑内容',
  replyDeadline: '要求回复截止',
  replyContent: '回复内容',
  challengeReviewer: '质疑审核人',
  challengeStatus: '质疑状态',
  challengeAttachments: '质疑附件',
  challengeCreatorName: '质疑创建人',
  challengeCreateTime: '质疑创建时间',
  voidStatus: '作废状态',
  voidReason: '作废原因'
})

/** 开标质疑日志视图：同名键改名后再入日志（见上方登记注释），返回新对象不回写 */
function challengeLogView(c) {
  return {
    content: c.content,
    replyDeadline: c.replyDeadline,
    replyContent: c.replyContent,
    challengeReviewer: c.reviewer,
    challengeStatus: c.status,
    challengeAttachments: c.attachments || [],
    challengeCreatorName: c.creatorName || '',
    challengeCreateTime: c.createTime || ''
  }
}

// 开标质疑记录（按提交时间倒序展示）
const mockChallenges = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    content: '对评标委员会技术分评分标准存在疑问，我司技术方案分项得分明显偏低，申请复核评分依据。',
    submitTime: '2026-07-26 15:00:00',
    replyDeadline: '2026-07-30 17:00:00',
    replyContent: '',
    reviewer: '李娜',
    status: '待审核',
    createTime: '2026-07-26 15:00:00'
  },
  {
    id: 2,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    content: '开标现场唱标金额与我司投标文件报价不一致，申请核对。',
    submitTime: '2026-07-26 10:20:00',
    replyDeadline: '2026-07-28 17:00:00',
    replyContent: '经核对，唱标金额有误，已更正为我司投标文件报价。',
    reviewer: '李娜',
    status: '已回复',
    createTime: '2026-07-26 10:20:00'
  },
  {
    id: 3,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    content: '对中标方测绘资质是否满足招标要求存在疑问，申请公开核查。',
    submitTime: '2026-06-12 14:00:00',
    replyDeadline: '2026-06-16 17:00:00',
    replyContent: '经核查中标方资质符合招标文件要求，质疑不成立，予以关闭。',
    reviewer: '李娜',
    status: '已关闭',
    createTime: '2026-06-12 14:00:00'
  },
  {
    id: 4,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    content: '对评标结果中商务分计算方式存在异议，申请复核商务评分明细。',
    submitTime: '2026-06-24 09:30:00',
    replyDeadline: '2026-06-27 17:00:00',
    replyContent: '',
    reviewer: '李娜',
    status: '待审核',
    createTime: '2026-06-24 09:30:00'
  },
  {
    id: 5,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    content: '开标记录中我司投标文件递交时间登记有误，申请更正。',
    submitTime: '2026-06-23 16:00:00',
    replyDeadline: '2026-06-25 17:00:00',
    replyContent: '已核对监控录像，递交时间更正为11:48，感谢指正。',
    reviewer: '李娜',
    status: '已回复',
    createTime: '2026-06-23 16:00:00'
  },
  {
    id: 6,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    content: '对中标方样品检测报告真实性存在疑问，申请提供检测机构复核。',
    submitTime: '2026-05-24 10:00:00',
    replyDeadline: '2026-05-28 17:00:00',
    replyContent: '检测报告经权威机构确认真实有效，质疑不成立，予以关闭。',
    reviewer: '李娜',
    status: '已关闭',
    createTime: '2026-05-24 10:00:00'
  },
  {
    id: 7,
    biddingId: 19,
    biddingName: '国网河南变电站智能巡视机器人采购',
    content: '本项目有效投标不足三家，对招标方废标决定申请书面说明依据。',
    submitTime: '2026-05-18 09:00:00',
    replyDeadline: '2026-05-21 17:00:00',
    replyContent: '依据招标文件废标条款，有效投标不足三家应予废标，已书面告知各投标人。',
    reviewer: '李娜',
    status: '已关闭',
    createTime: '2026-05-18 09:00:00'
  },
  {
    id: 8,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    content: '开标唱标环节我司技术分公示数值与现场记录不一致，申请核对。',
    submitTime: '2026-06-26 15:30:00',
    replyDeadline: '2026-06-29 17:00:00',
    replyContent: '经核对为公示笔误，已更正为现场记录数值。',
    reviewer: '李娜',
    status: '已回复',
    createTime: '2026-06-26 15:30:00'
  },
  {
    id: 9,
    biddingId: 29,
    biddingName: '国网陕西电能质量监测治理项目',
    content: '对价格分折算基准价的确定方式存在异议，申请复核。',
    submitTime: '2026-06-09 14:00:00',
    replyDeadline: '2026-06-12 17:00:00',
    replyContent: '',
    reviewer: '李娜',
    status: '待审核',
    createTime: '2026-06-09 14:00:00'
  },
  {
    id: 10,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    content: '对竞对投标报价是否低于成本价存在疑问，申请评标委员会说明。',
    submitTime: '2026-06-19 14:00:00',
    replyDeadline: '2026-06-23 17:00:00',
    replyContent: '评标委员会已要求相关投标人作出说明并认定报价合理。',
    reviewer: '李娜',
    status: '已回复',
    createTime: '2026-06-19 14:00:00'
  },
  {
    id: 11,
    biddingId: 13,
    biddingName: '国网安徽配电网自动化改造工程',
    content: '对招标文件中资质门槛设置是否具有排他性提出质疑。',
    submitTime: '2026-07-13 15:00:00',
    replyDeadline: '2026-07-16 17:00:00',
    replyContent: '',
    reviewer: '李娜',
    status: '待审核',
    createTime: '2026-07-13 15:00:00'
  },
  {
    id: 12,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    content: '对开标现场未按时开标的程序问题申请说明。',
    submitTime: '2026-06-21 11:00:00',
    replyDeadline: '2026-06-24 17:00:00',
    replyContent: '因设备故障延迟开标15分钟，已在开标记录中说明，质疑关闭。',
    reviewer: '李娜',
    status: '已关闭',
    createTime: '2026-06-21 11:00:00'
  },
  {
    id: 13,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    content: '对中标候选人公示期是否符合规定天数提出质疑。',
    submitTime: '2026-05-29 16:00:00',
    replyDeadline: '2026-06-02 17:00:00',
    replyContent: '公示期为法定3个工作日，符合规定，质疑关闭。',
    reviewer: '李娜',
    status: '已关闭',
    createTime: '2026-05-29 16:00:00'
  },
  {
    id: 14,
    biddingId: 26,
    biddingName: '国网湖南输电线路在线监测系统',
    content: '对评标专家组成是否存在回避情形提出质疑，申请核实。',
    submitTime: '2026-07-11 14:00:00',
    replyDeadline: '2026-07-15 17:00:00',
    replyContent: '',
    reviewer: '李娜',
    status: '待审核',
    createTime: '2026-07-11 14:00:00'
  }
]

function syncChallengeReminders() {
  mockChallenges.forEach((challenge) => {
    if (challenge.status !== '待审核') return
    const reviewerId =
      challenge.reviewerId ?? uniqueUserIdByName(challenge.reviewer) ?? currentUser().id
    challenge.reviewerId = reviewerId
    addReminderMock({
      type: '质疑回复',
      sourceType: 'biddingChallenge',
      sourceId: challenge.biddingId,
      sourceTodoId: challenge.id,
      content: `开标质疑待回复：${challenge.content.slice(0, 40)}`,
      project: challenge.biddingName,
      // 待办截止统一到分钟：工作台逾期判定只认 YYYY-MM-DD HH:mm，带秒的值永远不算逾期
      deadline: String(challenge.replyDeadline || challenge.submitTime).slice(0, 16),
      assigneeId: reviewerId,
      // 复核人写的是角色名时编号回落到当前登录人，姓名须与编号同一人
      assigneeName: getUserNameByIdMock(reviewerId) || challenge.reviewer,
      priority: 'high',
      path: '/bidding/list'
    })
  })
}
registerReminderScanner(syncChallengeReminders)

// 投标复盘记录
const mockReviews = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    name: '国网江苏智能巡检项目未中标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '招投标专员'],
    startDate: '2026-07-27',
    actualEndDate: null,
    projectSummary: '项目预算480万，我司排名第2，与中标方分差约3.5分。',
    coreReason: '技术方案在智能算法先进性维度得分低于竞对。',
    advantage: '商务报价具备竞争力，项目实施经验丰富。',
    weakness: '技术方案对新型AI巡检算法的阐述深度不足。',
    improvements: [
      { action: '补充AI巡检算法白皮书与专利材料', owner: '王建国', deadline: '2026-08-10' },
      { action: '建立行业标杆案例库供投标引用', owner: '张伟', deadline: '2026-08-20' },
      { action: '补齐智能巡检算法测试报告并完成评审', owner: '张伟', deadline: '2026-11-20' }
    ],
    experience: '技术方案需针对招标评分细则逐项对标，突出算法先进性论证。',
    remark: '',
    createTime: '2026-07-27 09:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    name: '苏州园区智慧安防中标复盘',
    reviewType: '中标复盘',
    owner: '张伟',
    participants: ['市场专员', '技术负责人', '商务专员'],
    startDate: '2026-06-22',
    actualEndDate: '2026-06-29',
    projectSummary: '项目预算260万，我司以255万中标，综合得分92.5分排名第一。',
    coreReason: '技术方案贴合园区安防实际场景，商务响应完整无偏离。',
    advantage: '本地化实施团队响应快，同类项目业绩丰富。',
    weakness: '投标报价偏保守，利润空间被压缩。',
    improvements: [
      { action: '建立安防类项目标准报价模型', owner: '李娜', deadline: '2026-07-15' },
      { action: '沉淀园区安防标杆方案模板', owner: '王建国', deadline: '2026-07-20' },
      { action: '复核安防项目报价模型并形成审批版', owner: '李娜', deadline: '2026-11-24' }
    ],
    experience: '贴合业主实际场景的技术方案是中标关键，报价需兼顾竞争力与利润。',
    remark: '经验已录入知识库',
    createTime: '2026-06-22 09:00:00'
  },
  {
    id: 3,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    name: '无锡规划一张图未中标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '测绘技术负责人'],
    startDate: '2026-06-12',
    actualEndDate: '2026-06-19',
    projectSummary: '项目预算380万，我司排名第三，技术分与前两名差距明显。',
    coreReason: '测绘专业深度不足，一张图数据治理方案缺乏亮点。',
    advantage: '平台开发经验充足，系统架构设计合理。',
    weakness: '缺乏测绘甲级团队支撑，数据治理方案不够专业。',
    improvements: [
      { action: '引入测绘甲级资质合作方组建联合体', owner: '张伟', deadline: '2026-08-01' },
      { action: '补强空间数据治理技术能力', owner: '王建国', deadline: '2026-08-15' },
      { action: '完成空间数据治理能力培训与案例沉淀', owner: '王强', deadline: '2026-11-28' }
    ],
    experience: '专业壁垒较高的项目需提前布局资质与联合体合作。',
    remark: '',
    createTime: '2026-06-12 09:00:00'
  },
  {
    id: 4,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    name: '扬州港智慧调度中标复盘',
    reviewType: '中标复盘',
    owner: '张伟',
    participants: ['市场总监', '技术负责人', '商务专员'],
    startDate: '2026-05-30',
    actualEndDate: '2026-06-06',
    projectSummary: '项目预算760万，我司以742万中标，综合得分94分排名第一。',
    coreReason: '港口自动化专项业绩突出，调度算法方案获专家高度认可。',
    advantage: '拥有多个港口调度项目实施经验，技术团队专业。',
    weakness: '实施周期评估偏乐观，需关注交付风险。',
    improvements: [
      { action: '制定港口项目实施风险管控清单', owner: '王强', deadline: '2026-06-30' }
    ],
    experience: '深耕垂直行业积累的专项业绩是高分中标的核心竞争力。',
    remark: '',
    createTime: '2026-05-30 09:00:00'
  },
  {
    id: 5,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    name: '冀北储能电站中标复盘',
    reviewType: '中标复盘',
    owner: '张伟',
    participants: ['市场专员', '储能技术负责人'],
    startDate: '2026-06-06',
    actualEndDate: null,
    projectSummary: '项目预算640万，我司以625万中标，综合得分93.5分排名第一。',
    coreReason: '储能管理系统技术方案先进，与电网调度接口设计完善。',
    advantage: '新能源与储能领域技术积累深厚。',
    weakness: '商务文件个别格式细节需进一步规范。',
    improvements: [
      { action: '完善储能类项目商务文件标准模板', owner: '李娜', deadline: '2026-06-25' }
    ],
    experience: '储能项目需重点突出与电网协同的技术方案。',
    remark: '',
    createTime: '2026-06-06 09:00:00'
  },
  {
    id: 6,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    name: '华电湖北水电监控未中标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '技术负责人'],
    startDate: '2026-06-24',
    actualEndDate: '2026-07-01',
    projectSummary: '项目预算890万，我司排名第二，与中标方相差2分。',
    coreReason: '本地化服务承诺不及中标方，运维响应时效评分偏低。',
    advantage: '技术方案完整，系统集成能力获认可。',
    weakness: '本地服务网点布局不足，运维承诺缺乏说服力。',
    improvements: [
      { action: '在湖北区域布局本地化运维网点', owner: '陈晨', deadline: '2026-09-01' },
      { action: '完善运维响应SLA承诺条款', owner: '王强', deadline: '2026-08-10' }
    ],
    experience: '大型监控项目本地化运维能力是评分关键项。',
    remark: '',
    createTime: '2026-06-24 09:00:00'
  },
  {
    id: 7,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    name: '广东电网计量终端未中标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '硬件产品经理'],
    startDate: '2026-05-24',
    actualEndDate: null,
    projectSummary: '项目预算430万，我司排名第四，价格竞争力不足。',
    coreReason: '报价高于中标方约8%，硬件成本控制能力偏弱。',
    advantage: '产品质量与稳定性口碑良好。',
    weakness: '供应链成本偏高，价格分失分较多。',
    improvements: [
      { action: '优化硬件供应链，引入多家供应商比价', owner: '李慧敏', deadline: '2026-08-05' }
    ],
    experience: '价格权重高的采购类项目需前置做好成本测算。',
    remark: '',
    createTime: '2026-05-24 09:00:00'
  },
  {
    id: 8,
    biddingId: 29,
    biddingName: '国网陕西电能质量监测治理项目',
    name: '陕西电能质量未中标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '技术负责人'],
    startDate: '2026-06-10',
    actualEndDate: null,
    projectSummary: '项目预算580万，我司排名第三，价格无优势。',
    coreReason: '报价高于中标方约10%，设备采购成本偏高。',
    advantage: '电能质量治理技术方案完整。',
    weakness: '设备选型成本控制不足，报价竞争力弱。',
    improvements: [
      { action: '与设备厂商谈判争取更优采购价', owner: '李慧敏', deadline: '2026-07-31' }
    ],
    experience: '设备密集型项目应联合供应商优化整体报价。',
    remark: '待复盘会议排期',
    createTime: '2026-06-11 09:00:00'
  },
  {
    id: 9,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    name: '山东功率预测中标复盘',
    reviewType: '中标复盘',
    owner: '张伟',
    participants: ['市场专员', '算法负责人'],
    startDate: '2026-07-05',
    actualEndDate: null,
    projectSummary: '项目预算720万，我司以698万中标，综合得分91分排名第一。',
    coreReason: '功率预测算法精度指标领先，软件著作权齐全。',
    advantage: '自研预测算法精度高，技术壁垒明显。',
    weakness: '实施进度计划编排略显紧张。',
    improvements: [
      { action: '细化功率预测项目实施里程碑计划', owner: '王强', deadline: '2026-07-30' }
    ],
    experience: '算法类项目核心指标的量化对比是打动评委的关键。',
    remark: '待中标通知书正式下发后启动',
    createTime: '2026-07-05 09:00:00'
  },
  {
    id: 10,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    name: '国电投光伏运维中标复盘',
    reviewType: '中标复盘',
    owner: '张伟',
    participants: ['市场专员', '运维产品经理'],
    startDate: '2026-06-18',
    actualEndDate: '2026-06-27',
    projectSummary: '项目预算470万，我司以458万中标，综合得分90.5分排名第一。',
    coreReason: '分布式光伏运维平台功能完备，SLA承诺有竞争力。',
    advantage: '光伏运维SaaS平台成熟，可快速交付。',
    weakness: '大规模站点接入的性能验证材料准备不足。',
    improvements: [
      { action: '补充平台大规模接入压测报告', owner: '王建国', deadline: '2026-07-20' }
    ],
    experience: '成熟平台产品结合明确SLA承诺可显著提升评分。',
    remark: '',
    createTime: '2026-06-18 09:00:00'
  },
  {
    id: 11,
    biddingId: 19,
    biddingName: '国网河南变电站智能巡视机器人采购',
    name: '河南巡视机器人废标复盘',
    reviewType: '未中标复盘',
    owner: '张伟',
    participants: ['市场专员', '硬件产品经理'],
    startDate: '2026-05-18',
    actualEndDate: '2026-05-25',
    projectSummary: '项目预算510万，因有效投标不足三家被废标。',
    coreReason: '市场关注度不足，竞争充分性不够导致废标。',
    advantage: '巡视机器人产品性能达标。',
    weakness: '招标信息跟踪不及时，未能提前评估投标充分性风险。',
    improvements: [
      { action: '建立招标信息早期预警与竞争分析机制', owner: '张伟', deadline: '2026-06-30' }
    ],
    experience: '关注废标风险，提前评估项目竞争充分性。',
    remark: '重新招标将再次参与',
    createTime: '2026-05-18 09:00:00'
  }
]

mockChallenges.push(
  ...Array.from({ length: 6 }, (_, index) => ({
    ...mockChallenges[index % 10],
    id: index + 15,
    biddingId: (index % 17) + 33,
    biddingName: `开标质疑处理场景${index + 1}`,
    title: `评分项质疑${index + 1}`,
    submitTime: `2026-07-${String(index + 3).padStart(2, '0')} 11:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)
const CHALLENGE_STATUS_COVERAGE = ['待审核', '已回复', '已关闭']
for (const status of CHALLENGE_STATUS_COVERAGE) {
  const existing = mockChallenges.filter((challenge) => challenge.status === status).length
  for (let index = existing; index < 10; index++) {
    const template = mockChallenges.find((challenge) => challenge.status === status)
    const id = Math.max(...mockChallenges.map((challenge) => challenge.id)) + 1
    const biddingId = (id % 17) + 33
    mockChallenges.push({
      ...template,
      id,
      biddingId,
      biddingName: `招投标项目${biddingId}`,
      content: `第${index + 1}条${status}质疑记录，要求核实评审过程及项目资料。`,
      submitTime: `2026-08-${String((id % 28) + 1).padStart(2, '0')} 10:00:00`,
      replyDeadline: `2026-09-${String((id % 28) + 1).padStart(2, '0')} 17:00:00`,
      replyContent: status === '待审核' ? '' : `${status}：已完成材料核对并记录处理结论。`,
      createTime: `2026-08-${String((id % 28) + 1).padStart(2, '0')} 10:00:00`,
      updateTime: `2026-08-${String((id % 28) + 1).padStart(2, '0')} 10:00:00`
    })
  }
}

// 已回复样例：挂到只有「未回复」质疑的正常项目上，同一项目里可对照未回复与已回复两种展示
const REPLIED_CHALLENGE_SAMPLES = [
  {
    biddingId: 29,
    biddingName: '国网陕西电能质量监测治理项目',
    content: '对技术评审中谐波治理方案的扣分理由存在疑问，申请提供评审意见原文。',
    submitTime: '2026-06-10 09:30:00',
    replyDeadline: '2026-06-13 17:00:00',
    replyContent: '已向评标委员会调取评审意见，扣分依据为方案未提供现场实测数据，原文已书面送达。',
    replyTime: '2026-06-12 16:20:00'
  },
  {
    biddingId: 26,
    biddingName: '国网湖南输电线路在线监测系统',
    content: '对资格审查阶段我司业绩证明被认定无效提出质疑，申请复核。',
    submitTime: '2026-07-12 10:00:00',
    replyDeadline: '2026-07-16 17:00:00',
    replyContent:
      '经复核，所附业绩合同缺少验收证明页，认定无效的结论维持，已电话告知我司投标负责人。',
    replyTime: '2026-07-15 11:05:00'
  },
  {
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    content: '对中标候选人公示中我司排名的计算过程申请说明。',
    submitTime: '2026-06-25 14:00:00',
    replyDeadline: '2026-06-28 17:00:00',
    replyContent: '招标代理已提供综合得分计算明细，我司排名第二，计算过程无误。',
    replyTime: '2026-06-27 10:40:00'
  }
]
for (const sample of REPLIED_CHALLENGE_SAMPLES) {
  mockChallenges.push({
    ...sample,
    id: Math.max(...mockChallenges.map((challenge) => challenge.id)) + 1,
    reviewer: '李娜',
    status: '已回复',
    createTime: sample.submitTime,
    updateTime: sample.replyTime
  })
}

mockReviews.push(
  ...Array.from({ length: 7 }, (_, index) => ({
    ...mockReviews[index % 8],
    id: index + 15,
    biddingId: (index % 17) + 33,
    biddingName: `投标复盘分析场景${index + 1}`,
    reviewType: index % 2 === 0 ? '中标复盘' : '未中标复盘',
    updateTime: '2026-07-10 09:00:00'
  }))
)
for (const reviewType of ['中标复盘', '未中标复盘']) {
  const existing = mockReviews.filter((review) => review.reviewType === reviewType).length
  for (let index = existing; index < 10; index++) {
    const template = mockReviews.find((review) => review.reviewType === reviewType)
    const id = Math.max(...mockReviews.map((review) => review.id)) + 1
    const biddingId = (id % 17) + 33
    mockReviews.push({
      ...template,
      id,
      biddingId,
      resultId: biddingId,
      biddingName: `招投标项目${biddingId}`,
      name: `${reviewType}样本${index + 1}`,
      reviewType,
      projectSummary: `${reviewType}项目总结：复核招标要求、团队协作、报价和交付风险。`,
      coreReason: '对照项目结果和评审要求完成原因分析。',
      advantage: '团队按计划完成投标工作并沉淀了相关经验。',
      weakness: '前期信息收集和跨部门复核仍有提升空间。',
      experience: '提前识别关键评分项并明确责任人和复核节点。',
      improvements: [
        { action: '更新项目复盘清单并组织团队分享', owner: '王建国', deadline: '2026-12-15' }
      ],
      createTime: `2026-08-${String((id % 28) + 1).padStart(2, '0')} 09:00:00`,
      updateTime: `2026-08-${String((id % 28) + 1).padStart(2, '0')} 09:00:00`
    })
  }
}

// 归一化：为复盘种子数据补齐新增字段（关联开标结果/评审人/评审意见/最后更新时间）
mockReviews.forEach((r, i) => {
  r.owner = ['超级管理员', '张伟', '李娜'][i % 3]
  if (!r.creatorName) r.creatorName = r.owner || '超级管理员'
  if (r.resultId == null) r.resultId = r.biddingId ?? null
  if (r.reviewer == null) r.reviewer = ['超级管理员', '张伟', '李娜', '王强'][i % 4]
  if (r.reviewComment == null) {
    r.reviewComment = ''
  }
  if (r.updateTime == null) r.updateTime = r.createTime || nowDateTime()
})

// 提交时间后一天，作为种子数据的回复时间
function nextDayTime(time: string): string {
  const d = new Date(String(time).replace(' ', 'T'))
  d.setDate(d.getDate() + 1)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// 归一化：为质疑种子数据补齐最后更新时间（基础数据仅有 createTime）与回复时间
mockChallenges.forEach((c) => {
  if (!c.creatorName) c.creatorName = c.reviewer || '超级管理员'
  if (c.updateTime == null) c.updateTime = c.createTime || nowDateTime()
  // 已回复/已关闭且有回复内容的种子数据补齐回复时间，待审核为空
  if (c.replyTime == null) {
    c.replyTime = c.status !== '待审核' && c.replyContent ? nextDayTime(c.submitTime) : null
  }
})

// 新登记质疑的编号接在种子之后：种子与补充样例已用到 21 以上，写死 21 会和已有记录撞号
let nextChallengeId = Math.max(...mockChallenges.map((challenge) => challenge.id)) + 1
let nextReviewId = 22
let nextImprovementId =
  Math.max(0, ...mockReviews.flatMap((review) => review.improvements.map((item) => item.id || 0))) +
  1

/**
 * 责任人以档案 ID 为准、姓名按档案反查：待办按 ID 做数据权限过滤，ID 与姓名错配会让待办派给看不到它的人。
 * 仅新增或改了责任人的措施校验档案存在；责任人已被删除的存量措施沿用已存姓名，否则整张复盘无法保存。
 * @param previous 该复盘已存的措施；种子归一化传 null 不校验（模块顶层抛错会中断整个 mock 注册）
 */
function normalizeImprovements(items = [], previous = null) {
  return items.map((item) => {
    const ownerId = item.ownerId ?? uniqueUserIdByName(item.owner) ?? null
    const archiveName = ownerId == null ? '' : getUserNameByIdMock(ownerId)
    const stored = previous?.find((prev) => prev.id != null && prev.id === item.id)
    if (
      ownerId != null &&
      !archiveName &&
      previous &&
      Number(stored?.ownerId) !== Number(ownerId)
    ) {
      throw new Error(`改进措施「${item.action || ''}」的责任人不存在`)
    }
    // 计划完成必填（决定待办截止时间）：新增措施与原本有值的措施都要填；
    // 存量措施原本就没填的放行，否则整张复盘无法保存
    if (previous && !String(item.deadline || '').trim() && (!stored || stored.deadline)) {
      throw new Error(`请填写改进措施「${item.action || ''}」的计划完成时间`)
    }
    // 完成情况只能走「登记完成情况」接口写入：编辑复盘时以已存值为准、新增措施一律未完成，
    // 避免前端带回的完成标记被清掉后又能重复登记，或新措施带着残留的完成标记入库。种子归一化不处理
    const completion = previous
      ? {
          completed: !!stored?.completed,
          completionNote: stored?.completionNote ?? '',
          completedTime: stored?.completedTime ?? '',
          completionAttachments: stored?.completionAttachments ?? []
        }
      : {}
    return {
      ...item,
      ...completion,
      id: item.id ?? nextImprovementId++,
      ownerId: ownerId == null ? null : Number(ownerId),
      owner: archiveName || stored?.owner || item.owner || ''
    }
  })
}

function dispatchImprovementReminders(review, previousIds = new Set()) {
  review.improvements.forEach((item) => {
    if (previousIds.has(item.id) || !item.ownerId || !item.owner) return
    addReminderMock({
      type: '改进措施',
      sourceType: 'biddingReviewImprovement',
      sourceId: review.biddingId,
      sourceTodoId: item.id,
      content: `投标复盘改进措施待办：${item.action}`,
      project: review.biddingName || review.name,
      deadline: item.deadline ? `${item.deadline} 18:00` : nowDateTime(),
      assigneeId: item.ownerId,
      assigneeName: item.owner,
      priority: 'normal',
      path: '/bidding/list'
    })
  })
}

// 带组织人员负责人的种子措施同步生成待办，方便工作台展示「招投标 > 改进措施」示例。
mockReviews[0].improvements.push(
  ...[
    ['完善智能巡检招标参数响应清单并完成技术复核', '赵敏', '2026-12-05'],
    ['建立巡检算法性能测试数据集与评估报告', '陈杰', '2026-12-08'],
    ['补充同类电网客户应用案例及验收材料', '刘洋', '2026-12-12'],
    ['完成投标技术方案交叉评审并归档问题清单', '李娜', '2026-12-15']
  ].map(([action, owner, deadline]) => ({ action, owner, deadline }))
)
mockReviews.forEach((review) => {
  review.improvements = normalizeImprovements(review.improvements || [])
  dispatchImprovementReminders(review)
})

/** 两个人员档案编号是否同一人（任一为空视为不同） */
function samePerson(a, b) {
  return a != null && b != null && Number(a) === Number(b)
}

/**
 * D78 / D81 / D86 经办人判定（质疑审核人 / 措施负责人）：按人员档案编号认定是当前用户本人，且该人员仍为启用状态。
 * 经办人已停用的不再享受经办人放行（用户决议），登记与范围外只读可见都回到数据范围 + 写权限校验
 * @param {unknown} handlerId 记录上的经办人档案编号
 * @param {unknown} me 当前用户档案编号，缺省取 currentUser().id
 */
function isActiveHandler(handlerId, me = currentUser().id) {
  return samePerson(handlerId, me) && isUserActiveMock(handlerId)
}

/**
 * D78 / D86 登记身份校验：对项目有写权限（开标复盘写权限 bidding:list:review，超管随该判定放行），
 * 或本条记录的经办人（质疑审核人 / 措施负责人，调用方按人员档案编号以 samePerson 判定，当前用户为空不算），其余拒绝
 * @param {boolean} isHandler 当前用户是否本条记录的经办人
 * @param {string} message 拒绝提示
 */
function assertHandlerOrReviewWriter(isHandler, message) {
  if (isHandler) return
  if (!personHasPerm(currentUser().id, 'bidding:list:review')) throw new Error(message)
}

// D81：当前用户是否该项目任一质疑的审核人或任一改进措施的负责人（不限状态），
// 供 bidding.ts 详情接口判定只读最小可见；经叶子模块注册，避免 bidding.ts 反向 import 本模块
registerBiddingHandlerResolver((biddingId) => {
  const me = currentUser().id
  if (me == null) return false
  const ofProject = (r) => Number(r.biddingId) === biddingId
  return (
    mockChallenges.some((c) => ofProject(c) && isActiveHandler(c.reviewerId, me)) ||
    mockReviews.some(
      (r) =>
        ofProject(r) && (r.improvements || []).some((item) => isActiveHandler(item.ownerId, me))
    )
  )
})

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 开标质疑列表 */
export function getChallengeListMock(params = {}) {
  const { biddingId, biddingName, status, page = 1, pageSize = 20 } = params || {}
  // D81：数据范围内照旧；范围外只放行本人审核的质疑
  const me = currentUser().id
  let list = mockChallenges
    .filter((c) => canAccessBiddingData(c.biddingId) || isActiveHandler(c.reviewerId, me))
    .sort((a, b) => (a.submitTime < b.submitTime ? 1 : -1))
  if (biddingId) list = list.filter((c) => c.biddingId === Number(biddingId))
  if (biddingName) list = list.filter((c) => c.biddingName.includes(biddingName))
  if (status) list = list.filter((c) => c.status === status)
  // 作废状态读取时派生（质疑不提供删除，统一作废审批，作废后保留留痕）
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map((c) => ({ ...c, ...deriveVoidState('challenge', c.id) }))
  return paged
}

/** 登记开标质疑 */
export function addChallengeMock(data) {
  assertBiddingDataAccess(data.biddingId, '质疑记录')
  assertBiddingWritable(data.biddingId)
  const newItem = {
    id: nextChallengeId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    content: data.content || '',
    submitTime: data.submitTime || nowDateTime(),
    replyDeadline: data.replyDeadline || null,
    replyContent: '',
    reviewer: data.reviewer || '',
    reviewerId: data.reviewerId ?? null,
    status: '待审核',
    attachments: data.attachments || [],
    creatorName: currentUser().name,
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  }
  mockChallenges.unshift(newItem)
  if (newItem.reviewerId != null && newItem.status === '待审核') {
    addReminderMock({
      type: '质疑回复',
      sourceType: 'biddingChallenge',
      sourceId: newItem.biddingId,
      sourceTodoId: newItem.id,
      content: `开标质疑待回复：${newItem.content.slice(0, 40)}`,
      project: newItem.biddingName,
      // 与种子同步口径：截止统一到分钟
      deadline: String(newItem.replyDeadline || newItem.submitTime).slice(0, 16),
      assigneeId: newItem.reviewerId,
      assigneeName: newItem.reviewer,
      priority: 'high',
      path: '/bidding/list'
    })
  }
  // 开标质疑挂到所属招投标项目的开标复盘模块
  recordAudit({
    entityType: 'biddingReview',
    entityId: newItem.biddingId,
    entityName: newItem.biddingName,
    action: 'action',
    summary: '登记开标质疑',
    // 质疑内容快照：日志里可见本次登记了什么
    data: challengeLogView(newItem)
  })
  return newItem
}

/** 登记质疑回复 */
export function replyChallengeMock(data) {
  const index = mockChallenges.findIndex((c) => c.id === data.id)
  if (index === -1) throw new Error('质疑记录不存在')
  // D81：本条质疑的审核人不受项目数据范围限制（按人员档案编号认人），其余人先校验数据范围
  // 审核人已停用时不再按审核人放行（用户决议，与 D86 停用负责人同口径），只剩写权限一条路
  const isReviewer = isActiveHandler(mockChallenges[index].reviewerId)
  if (!isReviewer) assertBiddingDataAccess(mockChallenges[index].biddingId, '质疑记录')
  assertBiddingWritable(mockChallenges[index].biddingId, { skipDataAccess: isReviewer })
  // 作废审批中 / 已作废的质疑不可再登记回复
  const { voidStatus } = deriveVoidState('challenge', data.id)
  if (voidStatus !== '正常') throw new Error(`该质疑记录${voidStatus}，不可登记回复`)
  // 只有待审核的质疑可登记回复：已回复/已关闭的不可重复提交
  if (mockChallenges[index].status !== '待审核') {
    throw new Error(`该质疑${mockChallenges[index].status}，不可重复登记回复`)
  }
  // 身份校验（D78）：对项目有写权限，或本条质疑的审核人（复用上方的 isReviewer），其余拒绝
  assertHandlerOrReviewWriter(isReviewer, '无权登记该质疑回复')
  // 回复内容必填：登记一次即转为已回复且不可再登记，空回复会把质疑锁成「已回复却没有内容」
  const replyContent = String(data.replyContent || '').trim()
  if (!replyContent) throw new Error('请填写回复内容')
  const before = challengeLogView(mockChallenges[index])
  mockChallenges[index] = {
    ...mockChallenges[index],
    replyContent,
    replyTime: nowDateTime(),
    // 审核人保留原值：不接受请求体传入的 reviewer / reviewerId，避免借登记回复改写审核人
    // 登记回复只做「待审核 → 已回复」一种流转，不接受前端传入的其他状态
    status: '已回复',
    updateTime: nowDateTime()
  }
  // 状态已固定流转为已回复，直接关闭对应的质疑提醒
  completeReminderBySourceMock('biddingChallenge', mockChallenges[index].id)
  // 质疑回复挂到所属招投标项目的开标复盘模块
  recordAudit({
    entityType: 'biddingReview',
    entityId: mockChallenges[index].biddingId,
    entityName: mockChallenges[index].biddingName,
    action: 'action',
    summary: `登记开标质疑回复，质疑状态变更为「${mockChallenges[index].status}」`,
    before,
    after: challengeLogView(mockChallenges[index])
  })
  return true
}

/** 登记改进措施完成情况：写入完成说明并联动关闭对应待办 */
export function completeImprovementMock(data) {
  const review = mockReviews.find((r) =>
    (r.improvements || []).some((item) => Number(item.id) === Number(data.id))
  )
  if (!review) throw new Error('改进措施不存在')
  // D81：本条措施的负责人不受项目数据范围限制（按人员档案编号认人），其余人先校验数据范围
  const target = review.improvements.find((item) => Number(item.id) === Number(data.id))
  // 责任人已停用时不再按负责人放行（用户决议），只剩写权限一条路
  const isOwner = isActiveHandler(target?.ownerId)
  if (!isOwner) assertBiddingDataAccess(review.biddingId, '改进措施')
  assertBiddingWritable(review.biddingId, { skipDataAccess: isOwner })
  // 所属复盘或措施本身作废审批中 / 已作废时不可再登记
  const reviewVoid = deriveVoidState('review', review.id).voidStatus
  if (reviewVoid !== '正常') throw new Error(`所属复盘${reviewVoid}，不可登记完成情况`)
  const itemVoid = deriveVoidState('improvement', data.id).voidStatus
  if (itemVoid !== '正常') throw new Error(`该改进措施${itemVoid}，不可登记完成情况`)
  const index = review.improvements.findIndex((item) => Number(item.id) === Number(data.id))
  const before = review.improvements[index]
  if (before.completed) throw new Error('该改进措施已登记完成')
  // 身份校验（D86，与 D78 同口径）：对项目有写权限，或本条措施的负责人（复用上方的 isOwner），其余拒绝
  assertHandlerOrReviewWriter(isOwner, '无权登记该改进措施完成情况')
  review.improvements[index] = {
    ...before,
    completed: true,
    completionNote: data.completionNote || '',
    completedTime: data.completedTime || nowDateTime(),
    completionAttachments: data.completionAttachments || []
  }
  completeReminderBySourceMock('biddingReviewImprovement', before.id)
  recordAudit({
    entityType: 'biddingReview',
    entityId: review.biddingId,
    entityName: review.biddingName || review.name,
    action: 'action',
    summary: `登记改进措施完成情况：${before.action}`
  })
  return true
}

/** 投标复盘列表 */
export function getReviewListMock(params = {}) {
  const { biddingId, biddingName, reviewType, page = 1, pageSize = 20 } = params || {}
  // D81：数据范围内照旧；范围外只返回含本人措施的复盘，且措施只保留本人负责的（责任人已停用的不再放行）
  const me = currentUser().id
  const ownItems = (r) => (r.improvements || []).filter((item) => isActiveHandler(item.ownerId, me))
  let list = mockReviews
    .map((r) => {
      if (canAccessBiddingData(r.biddingId)) return r
      const mine = ownItems(r)
      return mine.length ? { ...r, improvements: mine } : null
    })
    .filter(Boolean)
  if (biddingId) list = list.filter((r) => r.biddingId === Number(biddingId))
  if (biddingName) list = list.filter((r) => r.biddingName.includes(biddingName))
  if (reviewType) list = list.filter((r) => r.reviewType === reviewType)
  // 作废状态读取时派生（复盘不提供删除，作废后保留留痕）
  const paged = paginate(list, page, pageSize)
  return {
    ...paged,
    list: paged.list.map((r) => ({
      ...r,
      ...deriveVoidState('review', r.id),
      improvements: (r.improvements || []).map((item) => ({
        ...item,
        ...deriveVoidState('improvement', item.id)
      }))
    }))
  }
}

/** 新增投标复盘 */
export function addReviewMock(data) {
  assertBiddingDataAccess(data.biddingId, '投标复盘')
  assertBiddingWritable(data.biddingId)
  const newItem = {
    id: nextReviewId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    name: data.name || '',
    reviewType: data.reviewType || '',
    owner: currentUser().name,
    participants: data.participants || [],
    startDate: data.startDate || null,
    actualEndDate: data.actualEndDate || null,
    projectSummary: data.projectSummary || '',
    coreReason: data.coreReason || '',
    advantage: data.advantage || '',
    weakness: data.weakness || '',
    improvements: normalizeImprovements(data.improvements || [], []),
    experience: data.experience || '',
    attachments: data.attachments || [],
    resultId: data.resultId ?? data.biddingId ?? null,
    reviewer: data.reviewer || '',
    reviewComment: data.reviewComment || '',
    remark: data.remark || '',
    creatorName: currentUser().name,
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  }
  mockReviews.unshift(newItem)
  dispatchImprovementReminders(newItem)
  // 记录新增复盘操作日志（entityId 用 biddingId，按项目维度聚合开标复盘日志）
  recordAudit({
    entityType: 'biddingReview',
    entityId: newItem.biddingId,
    entityName: newItem.name || newItem.biddingName,
    action: 'create',
    summary: `新增投标复盘「${newItem.name || newItem.biddingName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newItem
  })
  return newItem
}

/** 更新投标复盘 */
export function updateReviewMock(id, data) {
  const index = mockReviews.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('复盘记录不存在')
  assertBiddingDataAccess(mockReviews[index].biddingId, '投标复盘')
  assertBiddingWritable(mockReviews[index].biddingId)
  // 作废审批中 / 已作废的复盘不可再编辑（已作废只读留痕）
  const { voidStatus } = deriveVoidState('review', id)
  if (voidStatus !== '正常') throw new Error(`该复盘记录${voidStatus}，不可编辑`)
  // 仅接收可编辑业务字段，负责人和创建信息由系统维护；旧客户端字段不会重新落库。
  const editable = [
    'biddingId',
    'biddingName',
    'name',
    'reviewType',
    'participants',
    'startDate',
    'actualEndDate',
    'projectSummary',
    'coreReason',
    'advantage',
    'weakness',
    'improvements',
    'experience',
    'attachments',
    'resultId',
    'reviewer',
    'reviewComment',
    'remark'
  ]
  data = Object.fromEntries(Object.entries(data || {}).filter(([key]) => editable.includes(key)))
  // 变更前快照，用于字段级差异
  const before = { ...mockReviews[index] }
  const previousImprovementIds = new Set(
    (mockReviews[index].improvements || []).map((item) => item.id)
  )
  const updatedData = { ...data }
  if (Array.isArray(data.improvements)) {
    updatedData.improvements = normalizeImprovements(
      data.improvements,
      mockReviews[index].improvements || []
    )
  } else {
    delete updatedData.improvements
  }
  mockReviews[index] = {
    ...mockReviews[index],
    ...updatedData,
    updateTime: nowDateTime()
  }
  dispatchImprovementReminders(mockReviews[index], previousImprovementIds)
  // entityId 用 biddingId，按项目维度聚合开标复盘日志
  recordUpdate(
    'biddingReview',
    mockReviews[index].biddingId,
    mockReviews[index].name || mockReviews[index].biddingName,
    before,
    data
  )
  return true
}

// 开标质疑同样统一走作废审批（无删除）；日志与质疑其余埋点一致挂 biddingReview、按项目聚合。
// 质疑作废后不可再登记回复，审批通过时一并作废未处理的「质疑回复」待办，避免待办无法关闭。
registerVoidTarget('challenge', {
  find: (id) => mockChallenges.find((c) => c.id === id),
  biddingIdOf: (r) => r.biddingId,
  labelOf: (r) => {
    const text = String(r.content || '')
    return `质疑「${text.length > 20 ? `${text.slice(0, 20)}…` : text}」`
  },
  auditType: 'biddingReview',
  notFound: '质疑记录不存在',
  onApproved: (r) =>
    voidReminderBySourceTodoMock(
      'biddingChallenge',
      r.id,
      '关联开标质疑已作废，待办状态变更为「已作废」'
    )
})

// 投标复盘不提供删除：统一走作废审批（申请/审批端点在 bidding.ts，配置在此登记）。
// 复盘作废后名下措施不可再登记完成情况，审批通过时作废各措施未处理的「改进措施」待办。
registerVoidTarget('review', {
  find: (id) => mockReviews.find((r) => r.id === id),
  biddingIdOf: (r) => r.biddingId,
  labelOf: (r) => `复盘「${r.name || r.biddingName}」`,
  auditType: 'biddingReview',
  notFound: '复盘记录不存在',
  // 名下措施有在途作废申请时不允许作废复盘：否则复盘先通过后，措施申请只能驳回（措施 guard 会拦「通过」）
  guard: (r) => {
    const itemIds = new Set((r.improvements || []).map((item) => Number(item.id)))
    const hasPendingItemApply = mockVoidApplies.some(
      (a) =>
        a.targetType === 'improvement' && a.status === '审批中' && itemIds.has(Number(a.targetId))
    )
    if (hasPendingItemApply) {
      throw new Error('名下改进措施有作废申请正在审批，请先处理该申请后再作废复盘')
    }
  },
  onApproved: (r) => {
    ;(r.improvements || []).forEach((item) =>
      voidReminderBySourceTodoMock(
        'biddingReviewImprovement',
        item.id,
        '所属复盘已作废，待办状态变更为「已作废」'
      )
    )
  }
})

// 改进措施按自身子项 ID 作废，关联所属复盘和项目；审批通过后保留留痕并关闭对应待办。
registerVoidTarget('improvement', {
  find: (id) => {
    for (const review of mockReviews) {
      const item = (review.improvements || []).find(
        (improvement) => Number(improvement.id) === Number(id)
      )
      if (item)
        return {
          ...item,
          biddingId: review.biddingId,
          biddingName: review.biddingName,
          reviewId: review.id,
          reviewName: review.name
        }
    }
    return null
  },
  biddingIdOf: (item) => item.biddingId,
  labelOf: (item) => `改进措施「${item.action}」`,
  auditType: 'biddingReview',
  notFound: '改进措施不存在',
  guard: (item) => {
    if (deriveVoidState('review', item.reviewId).voidStatus !== '正常') {
      throw new Error('所属复盘已作废或正在作废审批，不能单独作废改进措施')
    }
  },
  onApproved: (item) => voidReminderBySourceTodoMock('biddingReviewImprovement', item.id)
})

// 多条审批样例覆盖不同申请人和项目，供超管在工作台审批列表查看、审核。
function seedImprovementVoidApply(
  improvement,
  applicant,
  applyTime,
  reason,
  status = '审批中',
  comment = ''
) {
  const id = allocVoidApplyId()
  mockVoidApplies.push({
    id,
    biddingId: improvement.biddingId,
    targetType: 'improvement',
    targetId: improvement.id,
    targetLabel: `改进措施「${improvement.action}」`,
    reason,
    // 申请人编号与姓名成对写入：applicant 须是档案里唯一的姓名（作废撤回只按编号认人）
    applicant,
    applicantId: uniqueUserIdByName(applicant),
    applyTime,
    approver: VOID_APPROVER,
    approverId: 1,
    handler: status === '审批中' ? '' : VOID_APPROVER,
    // 种子按节点审批人（超管）本人处理，处理人编号与审批人编号成对：「我已审批」只按编号认人
    handlerId: status === '审批中' ? null : 1,
    status,
    comment,
    handleTime: status === '审批中' ? null : applyTime
  })
}

// 作废项目上的措施不生成在途作废申请：项目作废后写入守卫会拒绝审批，申请永远处理不掉
const seededImprovementItems = mockReviews
  .flatMap((review) =>
    review.improvements.map((item) => ({
      ...item,
      biddingId: review.biddingId,
      biddingName: review.biddingName
    }))
  )
  .filter((item) => !VOID_BIDDING_IDS.includes(Number(item.biddingId)))
const improvementVoidSamples = [
  {
    action: '补齐智能巡检算法测试报告并完成评审',
    applicant: '张伟',
    time: '2026-11-08 10:20',
    reason: '计划调整，措施内容已合并至新行动项'
  },
  {
    action: '复核安防项目报价模型并形成审批版',
    applicant: '李娜',
    time: '2026-11-09 14:05',
    reason: '复盘方案更新，原措施不再适用'
  },
  {
    action: '完成空间数据治理能力培训与案例沉淀',
    applicant: '王强',
    time: '2026-11-10 09:40',
    reason: '重复措施，申请作废'
  }
]
/**
 * 种子作废申请人取所属招投标项目的投标负责人：撤回要过项目数据范围，申请人须能访问该项目。
 * 负责人取不到（解析器未注册、项目无负责人）时回落超级管理员，仍是档案里唯一的人
 */
function seedVoidApplicantOf(improvement) {
  const owner = getBiddingOwner(improvement.biddingId)
  const name = owner?.id != null ? getUserNameByIdMock(owner.id) : ''
  return name || '超级管理员'
}
improvementVoidSamples.forEach((sample) => {
  const improvement = seededImprovementItems.find((item) => item.action === sample.action)
  if (improvement)
    seedImprovementVoidApply(
      improvement,
      seedVoidApplicantOf(improvement),
      sample.time,
      sample.reason
    )
})
const alreadyAppliedImprovementIds = new Set(
  mockVoidApplies
    .filter((apply) => apply.targetType === 'improvement')
    .map((apply) => Number(apply.targetId))
)
seededImprovementItems
  .filter((item) => !alreadyAppliedImprovementIds.has(Number(item.id)))
  .slice(0, 7)
  .forEach((improvement, index) => {
    const day = String(index + 11).padStart(2, '0')
    seedImprovementVoidApply(
      improvement,
      seedVoidApplicantOf(improvement),
      `2026-11-${day} 10:30`,
      `复盘措施已调整，申请作废旧行动项并保留项目历史记录（批次${index + 1}）`
    )
  })

// 开标质疑作废审批样例：工作台审批列表可查看、审批；作废项目上的质疑不生成（理由同改进措施）
const CHALLENGE_VOID_SAMPLES = [
  {
    applicant: '张伟',
    time: '2026-11-14 09:40',
    reason: '质疑已由招标方书面答复撤销，记录登记有误',
    status: '审批中'
  },
  {
    applicant: '李娜',
    time: '2026-11-15 15:10',
    reason: '重复登记同一质疑事项，保留首条记录',
    status: '审批中'
  },
  {
    applicant: '王建国',
    time: '2026-11-16 11:25',
    reason: '质疑对象填写错误，已重新登记',
    status: '已通过',
    comment: '同意作废'
  },
  {
    applicant: '张伟',
    time: '2026-11-17 16:05',
    reason: '质疑仍在处理中，暂不作废',
    status: '已驳回',
    comment: '质疑尚未关闭，驳回'
  }
]
mockChallenges
  .filter((c) => !VOID_BIDDING_IDS.includes(Number(c.biddingId)))
  .filter(
    (c) =>
      !mockVoidApplies.some(
        (a) => a.targetType === 'challenge' && Number(a.targetId) === Number(c.id)
      )
  )
  .slice(0, CHALLENGE_VOID_SAMPLES.length)
  .forEach((challenge, index) => {
    const s = CHALLENGE_VOID_SAMPLES[index]
    const text = String(challenge.content || '')
    mockVoidApplies.push({
      id: allocVoidApplyId(),
      biddingId: challenge.biddingId,
      targetType: 'challenge',
      targetId: challenge.id,
      targetLabel: `质疑「${text.length > 20 ? `${text.slice(0, 20)}…` : text}」`,
      reason: s.reason,
      // 申请人编号与姓名成对写入：applicant 须是档案里唯一的姓名（作废撤回只按编号认人）
      applicant: s.applicant,
      applicantId: uniqueUserIdByName(s.applicant),
      applyTime: s.time,
      approver: VOID_APPROVER,
      approverId: 1,
      handler: s.status === '审批中' ? '' : VOID_APPROVER,
      handlerId: s.status === '审批中' ? null : 1,
      status: s.status,
      comment: s.comment || '',
      handleTime: s.status === '审批中' ? null : s.time
    })
  })

// ==================== 操作日志基线登记 ====================
// 开标质疑与投标复盘同属 biddingReview 实体（埋点 entityId 都是所属招投标项目 id），
// 故在此合并两个数据源统一登记，不在 bidding.ts 里另登记一次
registerAuditBaseline('biddingReview', {
  records: () => [
    // 质疑走 challengeLogView：基线快照里质疑的审核人/状态不会被标成复盘的「评审人」
    ...mockChallenges.map((c) => ({
      ...challengeLogView(c),
      biddingId: c.biddingId,
      biddingName: c.biddingName,
      createTime: c.createTime,
      __kind: 'challenge'
    })),
    ...mockReviews.map((r) => ({ ...r, __kind: 'review' }))
  ],
  id: (r) => r.biddingId,
  name: (r) => (r.__kind === 'review' ? r.name || r.biddingName : r.biddingName),
  operator: (r) => (r.__kind === 'review' ? r.owner : r.challengeReviewer),
  time: (r) => r.createTime,
  summary: (r) =>
    r.__kind === 'review' ? `新增投标复盘「${r.name || r.biddingName}」` : '登记开标质疑',
  yieldOnAnyLog: true
})
