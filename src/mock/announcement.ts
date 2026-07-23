// @ts-nocheck
/**
 * 系统公告 Mock 数据
 * - 供工作台公告挂件展示，只读列表（后台管理为非目标）
 */

const mockAnnouncements = [
  {
    id: 1,
    title: '关于招投标项目二次负责人分配规则调整的通知',
    summary: '自本月起，商机转招投标后需在 3 个工作日内指定二次负责人，逾期系统自动提醒。',
    publishTime: '2026-07-15 09:00'
  },
  {
    id: 2,
    title: 'CRM 系统工作台功能升级说明',
    summary: '工作台支持挂件自由编排，可按个人习惯添加日历、统计卡等模块并保存布局。',
    publishTime: '2026-07-14 17:30'
  },
  {
    id: 3,
    title: '第三季度投标费用报销截止时间提醒',
    summary: '请各项目组于 9 月 25 日前完成本季度投标相关费用的报销提交。',
    publishTime: '2026-07-10 10:00'
  }
]

/** 公告列表（按发布时间倒序） */
export function getAnnouncementListMock() {
  return [...mockAnnouncements].sort((a, b) => b.publishTime.localeCompare(a.publishTime))
}
