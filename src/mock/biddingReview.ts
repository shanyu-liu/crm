// @ts-nocheck
/**
 * 开标质疑 + 投标复盘 Mock 数据
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册投标复盘审计字段中文名
registerEntityFields('biddingReview', {
  biddingName: '关联招投标项目',
  name: '复盘名称',
  reviewType: '复盘类型',
  owner: '负责人',
  startDate: '开始日期',
  planEndDate: '计划完成日期',
  actualEndDate: '实际完成日期',
  projectSummary: '项目总结',
  coreReason: '核心原因',
  advantage: '优势',
  weakness: '不足',
  experience: '经验总结',
  reportFile: '复盘报告',
  status: '复盘状态',
  remark: '备注'
})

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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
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
    reviewer: '招投标经理',
    status: '待审核',
    createTime: '2026-07-11 14:00:00'
  }
]

// 投标复盘记录
const mockReviews = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    name: '国网江苏智能巡检项目未中标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '招投标专员'],
    startDate: '2026-07-27',
    planEndDate: '2026-08-05',
    actualEndDate: null,
    projectSummary: '项目预算480万，我司排名第2，与中标方分差约3.5分。',
    coreReason: '技术方案在智能算法先进性维度得分低于竞对。',
    advantage: '商务报价具备竞争力，项目实施经验丰富。',
    weakness: '技术方案对新型AI巡检算法的阐述深度不足。',
    improvements: [
      { action: '补充AI巡检算法白皮书与专利材料', owner: '技术部', deadline: '2026-08-10' },
      { action: '建立行业标杆案例库供投标引用', owner: '市场部', deadline: '2026-08-20' }
    ],
    experience: '技术方案需针对招标评分细则逐项对标，突出算法先进性论证。',
    reportFile: '',
    status: '复盘中',
    remark: '',
    createTime: '2026-07-27 09:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    name: '苏州园区智慧安防中标复盘',
    reviewType: '中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '技术负责人', '商务专员'],
    startDate: '2026-06-22',
    planEndDate: '2026-06-30',
    actualEndDate: '2026-06-29',
    projectSummary: '项目预算260万，我司以255万中标，综合得分92.5分排名第一。',
    coreReason: '技术方案贴合园区安防实际场景，商务响应完整无偏离。',
    advantage: '本地化实施团队响应快，同类项目业绩丰富。',
    weakness: '投标报价偏保守，利润空间被压缩。',
    improvements: [
      { action: '建立安防类项目标准报价模型', owner: '商务部', deadline: '2026-07-15' },
      { action: '沉淀园区安防标杆方案模板', owner: '技术部', deadline: '2026-07-20' }
    ],
    experience: '贴合业主实际场景的技术方案是中标关键，报价需兼顾竞争力与利润。',
    reportFile: '苏州安防中标复盘报告.pdf',
    status: '已完成',
    remark: '经验已录入知识库',
    createTime: '2026-06-22 09:00:00'
  },
  {
    id: 3,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    name: '无锡规划一张图未中标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '测绘技术负责人'],
    startDate: '2026-06-12',
    planEndDate: '2026-06-20',
    actualEndDate: '2026-06-19',
    projectSummary: '项目预算380万，我司排名第三，技术分与前两名差距明显。',
    coreReason: '测绘专业深度不足，一张图数据治理方案缺乏亮点。',
    advantage: '平台开发经验充足，系统架构设计合理。',
    weakness: '缺乏测绘甲级团队支撑，数据治理方案不够专业。',
    improvements: [
      { action: '引入测绘甲级资质合作方组建联合体', owner: '市场部', deadline: '2026-08-01' },
      { action: '补强空间数据治理技术能力', owner: '技术部', deadline: '2026-08-15' }
    ],
    experience: '专业壁垒较高的项目需提前布局资质与联合体合作。',
    reportFile: '无锡规划未中标复盘报告.pdf',
    status: '已完成',
    remark: '',
    createTime: '2026-06-12 09:00:00'
  },
  {
    id: 4,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    name: '扬州港智慧调度中标复盘',
    reviewType: '中标复盘',
    owner: '招投标经理',
    participants: ['市场总监', '技术负责人', '商务专员'],
    startDate: '2026-05-30',
    planEndDate: '2026-06-08',
    actualEndDate: '2026-06-06',
    projectSummary: '项目预算760万，我司以742万中标，综合得分94分排名第一。',
    coreReason: '港口自动化专项业绩突出，调度算法方案获专家高度认可。',
    advantage: '拥有多个港口调度项目实施经验，技术团队专业。',
    weakness: '实施周期评估偏乐观，需关注交付风险。',
    improvements: [
      { action: '制定港口项目实施风险管控清单', owner: '交付部', deadline: '2026-06-30' }
    ],
    experience: '深耕垂直行业积累的专项业绩是高分中标的核心竞争力。',
    reportFile: '扬州港中标复盘报告.pdf',
    status: '已完成',
    remark: '',
    createTime: '2026-05-30 09:00:00'
  },
  {
    id: 5,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    name: '冀北储能电站中标复盘',
    reviewType: '中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '储能技术负责人'],
    startDate: '2026-06-06',
    planEndDate: '2026-06-15',
    actualEndDate: null,
    projectSummary: '项目预算640万，我司以625万中标，综合得分93.5分排名第一。',
    coreReason: '储能管理系统技术方案先进，与电网调度接口设计完善。',
    advantage: '新能源与储能领域技术积累深厚。',
    weakness: '商务文件个别格式细节需进一步规范。',
    improvements: [
      { action: '完善储能类项目商务文件标准模板', owner: '商务部', deadline: '2026-06-25' }
    ],
    experience: '储能项目需重点突出与电网协同的技术方案。',
    reportFile: '',
    status: '复盘中',
    remark: '',
    createTime: '2026-06-06 09:00:00'
  },
  {
    id: 6,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    name: '华电湖北水电监控未中标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '技术负责人'],
    startDate: '2026-06-24',
    planEndDate: '2026-07-02',
    actualEndDate: '2026-07-01',
    projectSummary: '项目预算890万，我司排名第二，与中标方相差2分。',
    coreReason: '本地化服务承诺不及中标方，运维响应时效评分偏低。',
    advantage: '技术方案完整，系统集成能力获认可。',
    weakness: '本地服务网点布局不足，运维承诺缺乏说服力。',
    improvements: [
      { action: '在湖北区域布局本地化运维网点', owner: '运营部', deadline: '2026-09-01' },
      { action: '完善运维响应SLA承诺条款', owner: '交付部', deadline: '2026-08-10' }
    ],
    experience: '大型监控项目本地化运维能力是评分关键项。',
    reportFile: '华电湖北未中标复盘报告.pdf',
    status: '已完成',
    remark: '',
    createTime: '2026-06-24 09:00:00'
  },
  {
    id: 7,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    name: '广东电网计量终端未中标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '硬件产品经理'],
    startDate: '2026-05-24',
    planEndDate: '2026-06-02',
    actualEndDate: null,
    projectSummary: '项目预算430万，我司排名第四，价格竞争力不足。',
    coreReason: '报价高于中标方约8%，硬件成本控制能力偏弱。',
    advantage: '产品质量与稳定性口碑良好。',
    weakness: '供应链成本偏高，价格分失分较多。',
    improvements: [
      { action: '优化硬件供应链，引入多家供应商比价', owner: '采购部', deadline: '2026-08-05' }
    ],
    experience: '价格权重高的采购类项目需前置做好成本测算。',
    reportFile: '',
    status: '复盘中',
    remark: '',
    createTime: '2026-05-24 09:00:00'
  },
  {
    id: 8,
    biddingId: 29,
    biddingName: '国网陕西电能质量监测治理项目',
    name: '陕西电能质量未中标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '技术负责人'],
    startDate: '2026-06-10',
    planEndDate: '2026-06-18',
    actualEndDate: null,
    projectSummary: '项目预算580万，我司排名第三，价格无优势。',
    coreReason: '报价高于中标方约10%，设备采购成本偏高。',
    advantage: '电能质量治理技术方案完整。',
    weakness: '设备选型成本控制不足，报价竞争力弱。',
    improvements: [
      { action: '与设备厂商谈判争取更优采购价', owner: '采购部', deadline: '2026-07-31' }
    ],
    experience: '设备密集型项目应联合供应商优化整体报价。',
    reportFile: '',
    status: '待复盘',
    remark: '待复盘会议排期',
    createTime: '2026-06-11 09:00:00'
  },
  {
    id: 9,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    name: '山东功率预测中标复盘',
    reviewType: '中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '算法负责人'],
    startDate: '2026-07-05',
    planEndDate: '2026-07-15',
    actualEndDate: null,
    projectSummary: '项目预算720万，我司以698万中标，综合得分91分排名第一。',
    coreReason: '功率预测算法精度指标领先，软件著作权齐全。',
    advantage: '自研预测算法精度高，技术壁垒明显。',
    weakness: '实施进度计划编排略显紧张。',
    improvements: [
      { action: '细化功率预测项目实施里程碑计划', owner: '交付部', deadline: '2026-07-30' }
    ],
    experience: '算法类项目核心指标的量化对比是打动评委的关键。',
    reportFile: '',
    status: '待复盘',
    remark: '待中标通知书正式下发后启动',
    createTime: '2026-07-05 09:00:00'
  },
  {
    id: 10,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    name: '国电投光伏运维中标复盘',
    reviewType: '中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '运维产品经理'],
    startDate: '2026-06-18',
    planEndDate: '2026-06-28',
    actualEndDate: '2026-06-27',
    projectSummary: '项目预算470万，我司以458万中标，综合得分90.5分排名第一。',
    coreReason: '分布式光伏运维平台功能完备，SLA承诺有竞争力。',
    advantage: '光伏运维SaaS平台成熟，可快速交付。',
    weakness: '大规模站点接入的性能验证材料准备不足。',
    improvements: [
      { action: '补充平台大规模接入压测报告', owner: '技术部', deadline: '2026-07-20' }
    ],
    experience: '成熟平台产品结合明确SLA承诺可显著提升评分。',
    reportFile: '国电投光伏中标复盘报告.pdf',
    status: '已完成',
    remark: '',
    createTime: '2026-06-18 09:00:00'
  },
  {
    id: 11,
    biddingId: 19,
    biddingName: '国网河南变电站智能巡视机器人采购',
    name: '河南巡视机器人废标复盘',
    reviewType: '未中标复盘',
    owner: '招投标经理',
    participants: ['市场专员', '硬件产品经理'],
    startDate: '2026-05-18',
    planEndDate: '2026-05-26',
    actualEndDate: '2026-05-25',
    projectSummary: '项目预算510万，因有效投标不足三家被废标。',
    coreReason: '市场关注度不足，竞争充分性不够导致废标。',
    advantage: '巡视机器人产品性能达标。',
    weakness: '招标信息跟踪不及时，未能提前评估投标充分性风险。',
    improvements: [
      { action: '建立招标信息早期预警与竞争分析机制', owner: '市场部', deadline: '2026-06-30' }
    ],
    experience: '关注废标风险，提前评估项目竞争充分性。',
    reportFile: '河南巡视机器人废标复盘报告.pdf',
    status: '已完成',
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
    status: ['待审核', '已回复', '已关闭'][index % 3],
    submitTime: `2026-07-${String(index + 3).padStart(2, '0')} 11:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockReviews.push(
  ...Array.from({ length: 7 }, (_, index) => ({
    ...mockReviews[index % 8],
    id: index + 15,
    biddingId: (index % 17) + 33,
    biddingName: `投标复盘分析场景${index + 1}`,
    reviewType: index % 2 === 0 ? '中标复盘' : '未中标复盘',
    status: ['待复盘', '复盘中', '已完成'][index % 3],
    ownerName: ['超级管理员', '张伟', '李娜'][index % 3],
    planDate: `2026-07-${String(index + 12).padStart(2, '0')}`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 归一化：为复盘种子数据补齐新增字段（关联开标结果/评审人/评审意见/最后更新时间）
// 改进措施子项补齐完成状态：已完成复盘→已完成，复盘中→进行中，其余→未开始
mockReviews.forEach((r, i) => {
  const itemStatus = r.status === '已完成' ? '已完成' : r.status === '复盘中' ? '进行中' : '未开始'
  ;(r.improvements || []).forEach((it) => {
    if (it.status == null) it.status = itemStatus
  })
  if (r.resultId == null) r.resultId = r.biddingId ?? null
  if (r.reviewer == null) r.reviewer = ['超级管理员', '张伟', '李娜', '王强'][i % 4]
  if (r.reviewComment == null) {
    r.reviewComment = r.status === '已完成' ? '复盘结论已评审通过，改进措施纳入知识库。' : ''
  }
  if (r.updateTime == null) r.updateTime = r.createTime || new Date().toLocaleString('zh-CN')
})

// 归一化：为质疑种子数据补齐最后更新时间（基础数据仅有 createTime）
mockChallenges.forEach((c) => {
  if (c.updateTime == null) c.updateTime = c.createTime || new Date().toLocaleString('zh-CN')
})

let nextChallengeId = 21
let nextReviewId = 22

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
  let list = [...mockChallenges].sort((a, b) => (a.submitTime < b.submitTime ? 1 : -1))
  if (biddingId) list = list.filter((c) => c.biddingId === Number(biddingId))
  if (biddingName) list = list.filter((c) => c.biddingName.includes(biddingName))
  if (status) list = list.filter((c) => c.status === status)
  return paginate(list, page, pageSize)
}

/** 登记开标质疑 */
export function addChallengeMock(data) {
  const newItem = {
    id: nextChallengeId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    content: data.content || '',
    submitTime: data.submitTime || new Date().toLocaleString('zh-CN'),
    replyDeadline: data.replyDeadline || null,
    replyContent: '',
    reviewer: data.reviewer || '',
    status: '待审核',
    attachments: data.attachments || [],
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockChallenges.unshift(newItem)
  // 开标质疑挂到所属招投标项目的开标复盘模块
  recordAudit({
    entityType: 'biddingReview',
    entityId: newItem.biddingId,
    entityName: newItem.biddingName,
    action: 'action',
    summary: '登记开标质疑'
  })
  return newItem
}

/** 登记质疑回复 */
export function replyChallengeMock(data) {
  const index = mockChallenges.findIndex((c) => c.id === data.id)
  if (index === -1) throw new Error('质疑记录不存在')
  mockChallenges[index] = {
    ...mockChallenges[index],
    replyContent: data.replyContent || '',
    reviewer: data.reviewer || mockChallenges[index].reviewer,
    status: data.status || '已回复',
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 质疑回复挂到所属招投标项目的开标复盘模块
  recordAudit({
    entityType: 'biddingReview',
    entityId: mockChallenges[index].biddingId,
    entityName: mockChallenges[index].biddingName,
    action: 'action',
    summary: '登记开标质疑回复'
  })
  return true
}

/** 投标复盘列表 */
export function getReviewListMock(params = {}) {
  const { biddingId, biddingName, reviewType, status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockReviews]
  if (biddingId) list = list.filter((r) => r.biddingId === Number(biddingId))
  if (biddingName) list = list.filter((r) => r.biddingName.includes(biddingName))
  if (reviewType) list = list.filter((r) => r.reviewType === reviewType)
  if (status) list = list.filter((r) => r.status === status)
  return paginate(list, page, pageSize)
}

/** 新增投标复盘 */
export function addReviewMock(data) {
  const newItem = {
    id: nextReviewId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    name: data.name || '',
    reviewType: data.reviewType || '',
    owner: data.owner || '',
    participants: data.participants || [],
    startDate: data.startDate || null,
    planEndDate: data.planEndDate || null,
    actualEndDate: data.actualEndDate || null,
    projectSummary: data.projectSummary || '',
    coreReason: data.coreReason || '',
    advantage: data.advantage || '',
    weakness: data.weakness || '',
    improvements: data.improvements || [],
    experience: data.experience || '',
    reportFile: data.reportFile || '',
    attachments: data.attachments || [],
    status: data.status || '待复盘',
    resultId: data.resultId ?? (data.biddingId ?? null),
    reviewer: data.reviewer || '',
    reviewComment: data.reviewComment || '',
    remark: data.remark || '',
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockReviews.unshift(newItem)
  // 记录新增复盘操作日志（entityId 用 biddingId，按项目维度聚合开标复盘日志）
  recordAudit({
    entityType: 'biddingReview',
    entityId: newItem.biddingId,
    entityName: newItem.name || newItem.biddingName,
    action: 'create',
    summary: `新增投标复盘「${newItem.name || newItem.biddingName}」`
  })
  return newItem
}

/** 更新投标复盘 */
export function updateReviewMock(id, data) {
  const index = mockReviews.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('复盘记录不存在')
  // 变更前快照，用于字段级差异
  const before = { ...mockReviews[index] }
  mockReviews[index] = {
    ...mockReviews[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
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

/** 删除投标复盘 */
export function deleteReviewMock(id) {
  const index = mockReviews.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('复盘记录不存在')
  const removed = mockReviews[index]
  mockReviews.splice(index, 1)
  // 记录删除复盘操作日志（entityId 用 biddingId，按项目维度聚合）
  recordAudit({
    entityType: 'biddingReview',
    entityId: removed.biddingId,
    entityName: removed.name || removed.biddingName,
    action: 'delete',
    summary: `删除投标复盘「${removed.name || removed.biddingName}」`
  })
  return true
}
