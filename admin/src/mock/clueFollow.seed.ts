// @ts-nocheck
/**
 * 线索跟进记录扩充种子（纯字面量，零 import）
 * 挂在 clue.seed.ts 中已分配的有效线索上；id 从 2 起（clue.ts 运行时自增取已有最大 id 之后）。
 * operator 为对应线索负责人姓名，须与 organization.ts 用户表一致。
 */
export const EXTRA_CLUE_FOLLOWS = [
  {
    id: 2,
    clueId: 17,
    followType: '拜访',
    content: '上门拜访客户设备部，了解配网监测现有系统情况，客户希望先做试点。',
    nextPlan: '提交试点方案',
    nextFollowTime: '2026-08-28 10:00:00',
    operator: '李四',
    createTime: '2026-08-20 10:05:00'
  },
  {
    id: 3,
    clueId: 21,
    followType: '电话',
    content: '电话确认需求范围，客户需覆盖 3 个地市供电局，计划十月启动采购。',
    nextPlan: '准备技术交流材料',
    nextFollowTime: '2026-09-05 14:00:00',
    operator: '赵六',
    createTime: '2026-08-22 16:40:00'
  },
  {
    id: 4,
    clueId: 25,
    followType: '微信',
    content: '客户发来机房拓扑与设备清单，需评估改造工作量。',
    nextPlan: '技术部出具评估报告',
    nextFollowTime: '2026-09-01 09:00:00',
    operator: '周八',
    createTime: '2026-08-25 11:20:00'
  },
  {
    id: 5,
    clueId: 30,
    followType: '电话',
    content: '分行科技部确认走单一来源采购的可能性较低，大概率公开招标。',
    nextPlan: '关注采购意向公开',
    nextFollowTime: '2026-09-10 10:00:00',
    operator: '王五',
    createTime: '2026-08-27 10:15:00'
  },
  {
    id: 6,
    clueId: 35,
    followType: '拜访',
    content: '与客户技术负责人交流理货系统现状，对方关注识别准确率与改造周期。',
    nextPlan: '安排同类项目案例演示',
    nextFollowTime: '2026-09-08 15:00:00',
    operator: '孙七',
    createTime: '2026-09-01 10:00:00'
  },
  {
    id: 7,
    clueId: 40,
    followType: '邮件',
    content: '已发送产品白皮书与报价区间，客户反馈预算基本匹配。',
    nextPlan: '约定方案汇报时间',
    nextFollowTime: '2026-09-09 10:00:00',
    operator: '吴九',
    createTime: '2026-09-02 15:10:00'
  },
  {
    id: 8,
    clueId: 44,
    followType: '拜访',
    content: '参加客户方案交流会，现场演示监管平台核心功能，客户反响较好。',
    nextPlan: '补充数据对接说明',
    nextFollowTime: '2026-09-12 10:00:00',
    operator: '周八',
    createTime: '2026-09-03 09:30:00'
  },
  {
    id: 9,
    clueId: 50,
    followType: '电话',
    content: '客户确认询价函将于 9 月 22 日发出，需提前准备资质材料。',
    nextPlan: '准备询价响应材料',
    nextFollowTime: '2026-09-20 09:00:00',
    operator: '李四',
    createTime: '2026-09-09 14:20:00'
  },
  {
    id: 10,
    clueId: 54,
    followType: '微信',
    content: '客户发来合作框架草案，技术部初评可行，需确认数据出境合规要求。',
    nextPlan: '法务评估合规风险',
    nextFollowTime: '2026-09-18 14:00:00',
    operator: '吴九',
    createTime: '2026-09-14 16:00:00'
  },
  {
    id: 11,
    clueId: 57,
    followType: '电话',
    content: '电话沟通扩容范围，客户希望新增交通与应急两类指标，需先看同类案例。',
    nextPlan: '发送同类项目案例材料',
    nextFollowTime: '2026-09-22 10:00:00',
    operator: '超级管理员',
    createTime: '2026-09-16 15:00:00'
  }
]
