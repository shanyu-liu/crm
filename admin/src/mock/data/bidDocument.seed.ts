// @ts-nocheck
/**
 * 标书制作 + 标书审核 种子数据
 *
 * 刻意做成零 import 的叶子模块：本项目在 mock 的 ESM 求值顺序上翻过车
 * （见 crm-mock-reverse-import-tdz——反向 import 反转求值顺序，
 * 下游模块顶层调用撞上种子数组的 TDZ，整个 mock 注册链全线不跑）。
 * 故本文件不得 import 任何模块，端点逻辑一律放 ../bidDocMaking.mock / ../bidDocReview.mock。
 *
 * 文件超 500 行是数据体量所致（40 条含完整审核流程节点的记录），非逻辑复杂度；
 * 这里只有字面量，没有任何可执行语句。
 */

// 标书制作记录种子（biddingId 对应招投标项目）
export const mockMakings = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    docName: '国网江苏智能巡检投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '张伟' },
      { name: '技术标', owner: '李娜' },
      { name: '资信标', owner: '王强' }
    ],
    collaborators: ['张伟', '李娜', '王强'],
    startDate: '2026-06-25',
    planDate: '2026-07-05',
    actualDate: '2026-07-04',
    fileName: '智能巡检投标文件V2.pdf',
    attachments: [
      { name: '智能巡检投标文件V2.pdf', size: 4096 },
      { name: '资质证书扫描件.zip', size: 8192 }
    ],
    // 审核状态与四个校验字段都不落在制作记录上：它们归审核侧且在审核侧可改，
    // 落快照会在审核人改值后静默过期，故由 enrichMaking 读取时按 makingId 反查最新审核记录派生
    owner: '张伟',
    remark: '按招标文件目录组织章节',
    createTime: '2026-06-25 09:00:00',
    updateTime: '2026-07-04 18:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    docName: '苏州园区智慧安防投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '李娜' },
      { name: '技术标', owner: '张伟' }
    ],
    collaborators: ['李娜', '张伟'],
    startDate: '2026-07-02',
    planDate: '2026-07-12',
    actualDate: null,
    fileName: '',
    attachments: [{ name: '智慧安防投标文件初稿.docx', size: 2048 }],
    // 本条有一轮「待审核」的审核记录，而提交审核的门槛是「制作完成」，
    owner: '李娜',
    remark: '',
    createTime: '2026-07-02 10:00:00',
    updateTime: '2026-07-08 15:00:00'
  },
  {
    id: 3,
    // 与审核记录 id=3 配套，同样挂非作废项目（详见该审核种子处的说明）
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    docName: '南京地铁5号线综合监控投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '王五' },
      { name: '技术标', owner: '张伟' }
    ],
    collaborators: ['王五', '张伟'],
    startDate: '2026-06-28',
    planDate: '2026-07-10',
    actualDate: '2026-07-09',
    fileName: '',
    attachments: [{ name: '南京地铁5号线综合监控投标文件定稿.docx', size: 3072 }],
    owner: '王五',
    remark: '前序节点已通过，待终审',
    createTime: '2026-06-28 09:30:00',
    updateTime: '2026-07-09 18:00:00'
  },
  // 包含已撤回、审核中、驳回后重提等审核状态样本
  {
    id: 4,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    docName: '省人民医院智慧病房投标文件',
    version: 3,
    sections: [
      { name: '商务标', owner: '李娜' },
      { name: '技术标', owner: '钱十二' },
      { name: '资信标', owner: '孙丽丽' }
    ],
    collaborators: ['李娜', '钱十二', '孙丽丽'],
    startDate: '2026-07-01',
    planDate: '2026-07-16',
    actualDate: '2026-07-15',
    fileName: '',
    attachments: [{ name: '智慧病房投标文件V3定稿.pdf', size: 5120 }],
    owner: '李娜',
    remark: '首轮被驳回后按意见整改，第二轮通过',
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-18 17:30:00'
  },
  {
    id: 5,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    docName: '无锡国土空间规划一张图投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '王五' },
      { name: '技术标', owner: '褚十五' }
    ],
    collaborators: ['王五', '褚十五'],
    startDate: '2026-07-03',
    planDate: '2026-07-14',
    actualDate: '2026-07-13',
    fileName: '',
    attachments: [{ name: '国土空间规划一张图投标文件.pdf', size: 3584 }],
    owner: '王五',
    remark: '审核已通过',
    createTime: '2026-07-03 09:30:00',
    updateTime: '2026-07-14 16:00:00'
  },
  {
    id: 6,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    docName: '扬州港智慧港口调度投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '张伟' },
      { name: '技术标', owner: '钱十二' },
      { name: '服务方案', owner: '卫十六' }
    ],
    collaborators: ['张伟', '钱十二', '卫十六'],
    startDate: '2026-06-20',
    planDate: '2026-06-30',
    actualDate: '2026-06-29',
    fileName: '',
    attachments: [
      { name: '智慧港口调度投标文件V2.pdf', size: 4608 },
      { name: '专家评审记录表.pdf', size: 768 }
    ],
    owner: '张伟',
    remark: '专家评审通过，已中标',
    createTime: '2026-06-20 09:00:00',
    updateTime: '2026-07-02 15:00:00'
  },
  {
    id: 7,
    biddingId: 9,
    biddingName: '国能江苏火电厂智能燃料管控系统',
    docName: '国能江苏智能燃料管控投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '陈晨' },
      { name: '技术标', owner: '褚十五' }
    ],
    collaborators: ['陈晨', '褚十五'],
    startDate: '2026-08-01',
    planDate: '2026-08-20',
    actualDate: '2026-08-18',
    fileName: '',
    attachments: [{ name: '智能燃料管控投标文件.docx', size: 2560 }],
    owner: '陈晨',
    remark: '审核中，终审节点待处理',
    createTime: '2026-08-01 10:00:00',
    updateTime: '2026-08-21 11:00:00'
  },
  {
    id: 8,
    biddingId: 11,
    biddingName: '江苏电网调度自动化系统升级',
    docName: '江苏电网调度自动化投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '张伟' },
      { name: '技术标', owner: '李娜' }
    ],
    collaborators: ['张伟', '李娜'],
    startDate: '2026-08-05',
    planDate: '2026-08-22',
    actualDate: '2026-08-20',
    fileName: '',
    attachments: [{ name: '调度自动化投标文件.pdf', size: 3072 }],
    owner: '张伟',
    remark: '刚提交审核，首节点待处理',
    createTime: '2026-08-05 09:00:00',
    updateTime: '2026-08-20 17:00:00'
  },
  {
    id: 9,
    biddingId: 12,
    biddingName: '大唐淮南电厂智慧安全管控平台',
    docName: '大唐淮南智慧安全管控投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '赵敏敏' },
      { name: '技术标', owner: '钱十二' }
    ],
    collaborators: ['赵敏敏', '钱十二'],
    startDate: '2026-07-20',
    planDate: '2026-08-10',
    actualDate: '2026-08-08',
    fileName: '',
    attachments: [{ name: '智慧安全管控投标文件V2.docx', size: 2816 }],
    owner: '赵敏敏',
    remark: '合规审核被驳回，待整改后重新发起',
    createTime: '2026-07-20 09:00:00',
    updateTime: '2026-08-12 14:30:00'
  },
  {
    id: 10,
    biddingId: 14,
    biddingName: '浙江海上风电场智能运维平台',
    docName: '浙江海上风电智能运维投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '李娜' },
      { name: '技术标', owner: '卫十六' }
    ],
    collaborators: ['李娜', '卫十六'],
    startDate: '2026-07-25',
    planDate: '2026-08-14',
    actualDate: '2026-08-12',
    fileName: '',
    attachments: [{ name: '海上风电智能运维投标文件.pdf', size: 3328 }],
    owner: '李娜',
    remark: '申请人撤回了上一轮审核，可修改后重投',
    createTime: '2026-07-25 09:00:00',
    updateTime: '2026-08-13 10:00:00'
  },
  {
    id: 11,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    docName: '国网山东功率预测投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '王强' },
      { name: '技术标', owner: '钱十二' }
    ],
    collaborators: ['王强', '钱十二'],
    startDate: '2026-06-15',
    planDate: '2026-06-28',
    actualDate: '2026-06-27',
    fileName: '',
    attachments: [{ name: '功率预测投标文件V2.pdf', size: 4096 }],
    owner: '王强',
    remark: '当前允许重新发起审核',
    createTime: '2026-06-15 09:00:00',
    updateTime: '2026-07-20 16:00:00'
  },
  {
    id: 12,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    docName: '张家口储能电站管理投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '陈晨' },
      { name: '技术标', owner: '褚十五' },
      { name: '资信标', owner: '周婷婷' }
    ],
    collaborators: ['陈晨', '褚十五', '周婷婷'],
    startDate: '2026-06-10',
    planDate: '2026-06-25',
    actualDate: '2026-06-24',
    fileName: '',
    attachments: [{ name: '储能电站管理投标文件V2定稿.pdf', size: 5632 }],
    owner: '陈晨',
    remark: '合规审核通过，已中标',
    createTime: '2026-06-10 09:00:00',
    updateTime: '2026-06-27 17:00:00'
  },
  {
    id: 13,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    docName: '广东电网智能计量终端投标文件',
    version: 3,
    sections: [
      { name: '商务标', owner: '郑十' },
      { name: '技术标', owner: '钱十二' }
    ],
    collaborators: ['郑十', '钱十二'],
    startDate: '2026-05-20',
    planDate: '2026-06-12',
    actualDate: '2026-06-10',
    fileName: '',
    attachments: [{ name: '智能计量终端投标文件V3定稿.pdf', size: 4864 }],
    owner: '郑十',
    remark: '连续两轮驳回后第三轮通过，重审次数 2',
    createTime: '2026-05-20 09:00:00',
    updateTime: '2026-06-20 17:00:00'
  },
  {
    id: 14,
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    docName: '中广核辐射监测数据平台投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '孙七' },
      { name: '技术标', owner: '褚十五' }
    ],
    collaborators: ['孙七', '褚十五'],
    startDate: '2026-08-08',
    planDate: '2026-08-26',
    actualDate: '2026-08-25',
    fileName: '',
    attachments: [{ name: '辐射监测数据平台投标文件.pdf', size: 3840 }],
    owner: '孙七',
    remark: '专家评审中，终审节点待处理',
    createTime: '2026-08-08 09:00:00',
    updateTime: '2026-08-26 15:00:00'
  },
  // 同一项目内两份标书：一份已通过审核、一份从未提交审核，作为列表状态对照
  {
    id: 15,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    docName: '三峡陆上风电集控中心投标文件（商务卷）',
    version: 2,
    sections: [
      { name: '商务标', owner: '李娜' },
      { name: '资信标', owner: '孙丽丽' }
    ],
    collaborators: ['李娜', '孙丽丽'],
    startDate: '2026-05-15',
    planDate: '2026-06-05',
    actualDate: '2026-06-04',
    fileName: '',
    attachments: [{ name: '陆上风电集控中心商务卷定稿.pdf', size: 4352 }],
    owner: '李娜',
    remark: '不可删除、不可重新发起审核',
    createTime: '2026-05-15 09:00:00',
    updateTime: '2026-06-08 17:00:00'
  },
  {
    id: 16,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    docName: '三峡陆上风电集控中心投标文件（技术卷）',
    version: 1,
    sections: [{ name: '技术标', owner: '钱十二' }],
    collaborators: ['钱十二'],
    startDate: '2026-05-18',
    planDate: '2026-06-06',
    actualDate: null,
    fileName: '',
    attachments: [],
    // 从未提交审核，制作侧派生的审核状态为「未提交」，可删除
    owner: '钱十二',
    remark: '技术卷仍在编写，未提交审核',
    createTime: '2026-05-18 09:00:00',
    updateTime: '2026-06-06 11:00:00'
  },
  {
    id: 17,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    docName: '国电投上海分布式光伏运维投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '张伟' },
      { name: '技术标', owner: '卫十六' }
    ],
    collaborators: ['张伟', '卫十六'],
    startDate: '2026-05-10',
    planDate: '2026-05-28',
    actualDate: '2026-05-27',
    fileName: '',
    attachments: [{ name: '分布式光伏运维投标文件定稿.pdf', size: 3200 }],
    owner: '张伟',
    remark: '内部审核通过，已中标转合同',
    createTime: '2026-05-10 09:00:00',
    updateTime: '2026-05-30 16:00:00'
  },
  {
    id: 18,
    // 挂在生成段项目上（id 33-49 由 bidding.ts 末尾批量生成），
    // 使招投标列表翻页后的项目也有标书数据，不只集中在前 30 条种子
    biddingId: 35,
    biddingName: '轨道交通智能运维平台升级-03',
    docName: '轨道交通智能运维平台升级投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '陈晨' },
      { name: '技术标', owner: '褚十五' }
    ],
    collaborators: ['陈晨', '褚十五'],
    startDate: '2026-07-10',
    planDate: '2026-07-28',
    // 驳回后整改完重新保存会覆盖完成时间，故落在 V1 提交（07-27）之后、V2 提交（07-31）之前，
    // 与另外三组多轮样本（making 1/4/13）口径一致
    actualDate: '2026-07-30',
    fileName: '',
    attachments: [{ name: '轨道交通智能运维投标文件V2定稿.pdf', size: 4224 }],
    owner: '陈晨',
    remark: '驳回一轮后通过',
    createTime: '2026-07-10 09:00:00',
    updateTime: '2026-08-02 17:00:00'
  },
  {
    id: 19,
    // 超管负责的在制标书：工作台「标书制作」小类要有超管的演示数据（计划完成时间未到实际完成）；
    // 挂在未作废项目上（1/2/7/10/13/25 为作废项目，作废项目的标书不提醒）
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    docName: '南京地铁5号线综合监控投标文件（资信卷）',
    version: 1,
    sections: [{ name: '资信标', owner: '超级管理员' }],
    collaborators: ['超级管理员'],
    startDate: '2026-08-25',
    planDate: '2026-09-05',
    actualDate: null,
    fileName: '',
    attachments: [],
    owner: '超级管理员',
    remark: '补充业绩证明与资信材料',
    createTime: '2026-08-25 09:00:00',
    updateTime: '2026-08-28 17:00:00'
  }
]

// 标书审核记录种子
export const mockDocReviews = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    makingId: 1,
    docName: '国网江苏智能巡检投标文件',
    reviewVersion: 2,
    // 审核人取自用户档案（src/mock/organization.ts），reviewerId 与 reviewer 指同一主体：
    // 加 reviewerId 是为了「待我审核」按登录人ID精确匹配，按姓名匹配会在改名后静默失效
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '通过',
        comment: '商务部分齐全，同意。',
        handledAt: '2026-07-04 11:20:00'
      },
      {
        nodeOrder: 2,
        node: '合规复审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '资质文件符合要求。',
        handledAt: '2026-07-05 10:05:00'
      },
      {
        nodeOrder: 3,
        node: '总经理终审',
        role: '总经理',
        // 与用户档案对齐：id=1 姓名为「超级管理员」（见 src/mock/organization.ts）
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '同意提交投标。',
        handledAt: '2026-07-05 17:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-04 09:00:00',
    planDate: '2026-07-05',
    actualDate: '2026-07-05',
    reviewStatus: '已通过',
    // 四个校验字段本轮从制作侧迁入审核侧，由审核人在审核时填写
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    // 已通过：不允许重新发起审核
    reviewSummary: '标书内容完整，商务与技术响应齐全，同意提交。',
    attachments: [{ name: '标书审核意见书V2.pdf', size: 1024 }],
    rejectReason: '',
    // 本条是 V2：首轮（id=4）被驳回后整改重投，故重审次数为 1
    reReviewCount: 1,
    applicant: '张伟',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-07-04 09:00:00',
    updateTime: '2026-07-05 17:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    makingId: 2,
    docName: '苏州园区智慧安防投标文件',
    reviewVersion: 1,
    // 首节点挂 admin（id=1），保证「待本人审核」默认视图开箱非空；
    // 后续节点为「未开始（0）」——激活节点在数据上唯一，不靠「最小序号」派生
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '待审核',
        comment: '',
        handledAt: null
      },
      {
        nodeOrder: 2,
        node: '合规复审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '未开始',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-08 16:00:00',
    planDate: '2026-07-13',
    actualDate: null,
    reviewStatus: '待审核',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '',
    reviewSummary: '',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '李娜',
    finalReviewer: '',
    remark: '待制作完成后提交审核',
    createTime: '2026-07-08 16:00:00',
    updateTime: '2026-07-08 16:00:00'
  },
  {
    id: 3,
    // 挂在非作废项目上：biddingId 1/2 都在 bidding.ts 的 VOID_BIDDING_IDS 里，
    // 只出现在列表页「已作废」Tab，从「进行中」点不进去，覆盖不到这条演示路径
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    makingId: 3,
    docName: '南京地铁5号线综合监控投标文件',
    reviewVersion: 2,
    // 首节点已通过，激活节点是最后一个节点且挂 admin（id=1）——
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '商务与技术标均已完稿，同意报终审。',
        handledAt: '2026-07-10 10:30:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '待审核',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-09 18:30:00',
    planDate: '2026-07-12',
    actualDate: null,
    // 已有节点作出结论、整轮尚未结束，故是「审核中」而非「待审核」
    reviewStatus: '审核中',
    // 前序节点已校验通过，终审人可直接沿用或改判
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    // 终审通过时由审核人在处理表单中填写审核结论
    reviewSummary: '初审意见：商务与技术标均已完稿。',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '王五',
    finalReviewer: '',
    remark: '',
    createTime: '2026-07-09 18:30:00',
    updateTime: '2026-07-10 10:30:00'
  },
  // 制作侧审核状态只由最新一轮（reviewVersion 最大）决定
  {
    id: 4,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    makingId: 1,
    docName: '国网江苏智能巡检投标文件',
    // 与 id=1 那条同属一份标书的首轮：本轮被驳回，故 V2 重审次数为 1
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '驳回',
        comment: '技术偏离表缺项，退回补充。',
        handledAt: '2026-06-30 15:40:00'
      },
      {
        nodeOrder: 2,
        node: '合规复审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '未开始',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-06-30 09:00:00',
    planDate: '2026-07-02',
    actualDate: '2026-06-30',
    reviewStatus: '已驳回',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '不通过',
    missingList: '技术偏离表未逐项应答；缺少项目经理资格证明',
    reviewSummary: '商务部分可用，技术响应需补齐后重投。',
    attachments: [],
    rejectReason: '必填项校验不通过：技术偏离表缺项、项目经理资格证明缺失',
    reReviewCount: 0,
    applicant: '张伟',
    finalReviewer: '王五',
    remark: '',
    createTime: '2026-06-30 09:00:00',
    updateTime: '2026-06-30 15:40:00'
  },
  {
    id: 5,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    makingId: 4,
    docName: '省人民医院智慧病房投标文件',
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '驳回',
        comment: '格式与必填项均有问题，退回整改。',
        handledAt: '2026-07-11 16:20:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '未开始',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-11 09:00:00',
    planDate: '2026-07-14',
    actualDate: '2026-07-11',
    reviewStatus: '已驳回',
    formatCheckStatus: '不通过',
    formatIssues: '页眉页脚未按招标文件模板；目录页码与正文不一致',
    requiredCheckStatus: '不通过',
    missingList: '缺少医疗器械经营许可证；缺少同类医院业绩证明',
    reviewSummary: '整体框架可用，格式与资质附件须补齐。',
    attachments: [{ name: '智慧病房审核意见书V1.pdf', size: 640 }],
    rejectReason: '格式校验与必填项校验均不通过，须按意见整改后重新提交',
    reReviewCount: 0,
    applicant: '李娜',
    finalReviewer: '赵六',
    remark: '',
    createTime: '2026-07-11 09:00:00',
    updateTime: '2026-07-11 16:20:00'
  },
  {
    id: 6,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    makingId: 4,
    docName: '省人民医院智慧病房投标文件',
    // 整改后第二轮：全节点通过，制作侧派生为「已通过」
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '格式已按模板修订，资质补齐。',
        handledAt: '2026-07-17 10:15:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '同意定稿并审核通过。',
        handledAt: '2026-07-18 17:30:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-16 09:30:00',
    planDate: '2026-07-19',
    actualDate: '2026-07-18',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '整改到位，格式与必填项均通过，审核通过。',
    attachments: [{ name: '智慧病房审核意见书V2.pdf', size: 896 }],
    rejectReason: '',
    reReviewCount: 1,
    applicant: '李娜',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-07-16 09:30:00',
    updateTime: '2026-07-18 17:30:00'
  },
  {
    id: 7,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    makingId: 5,
    docName: '无锡国土空间规划一张图投标文件',
    // 已通过且无需重复审核
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '商务响应完整。',
        handledAt: '2026-07-14 11:00:00'
      },
      {
        nodeOrder: 2,
        node: '分公司复审',
        role: '分公司经理',
        reviewer: '孙七',
        reviewerId: 6,
        status: '通过',
        comment: '同意，暂不审核通过，等待澄清答复后再定稿。',
        handledAt: '2026-07-14 16:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-13 17:00:00',
    planDate: '2026-07-15',
    actualDate: '2026-07-14',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '审核通过，待招标方澄清答复后再决定是否审核通过。',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '王五',
    finalReviewer: '孙七',
    remark: '等待澄清答复，暂不定稿定稿',
    createTime: '2026-07-13 17:00:00',
    updateTime: '2026-07-14 16:00:00'
  },
  {
    id: 8,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    makingId: 6,
    docName: '扬州港智慧港口调度投标文件',
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '技术专家评审',
        role: '技术工程师',
        reviewer: '钱十二',
        reviewerId: 9,
        status: '通过',
        comment: '调度算法方案与招标技术要求匹配。',
        handledAt: '2026-07-01 15:20:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '专家意见无异议，审核通过。',
        handledAt: '2026-07-02 15:00:00'
      }
    ],
    reviewType: '专家评审',
    submitTime: '2026-06-30 09:00:00',
    planDate: '2026-07-03',
    actualDate: '2026-07-02',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '专家评审通过，技术与商务响应齐全，审核通过。',
    attachments: [{ name: '专家评审记录表.pdf', size: 768 }],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '张伟',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-06-30 09:00:00',
    updateTime: '2026-07-02 15:00:00'
  },
  {
    id: 9,
    biddingId: 9,
    biddingName: '国能江苏火电厂智能燃料管控系统',
    makingId: 7,
    docName: '国能江苏智能燃料管控投标文件',
    // 审核中：首节点已通过、末节点激活并挂 admin（id=1），「待本人审核」默认视图可见
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '商务标齐全，报终审。',
        handledAt: '2026-08-21 11:00:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '待审核',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-08-20 17:30:00',
    planDate: '2026-08-24',
    actualDate: null,
    reviewStatus: '审核中',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    // 在途轮次仍处于审核中
    reviewSummary: '初审意见：商务标齐全。',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '陈晨',
    finalReviewer: '',
    remark: '',
    createTime: '2026-08-20 17:30:00',
    updateTime: '2026-08-21 11:00:00'
  },
  {
    id: 10,
    biddingId: 11,
    biddingName: '江苏电网调度自动化系统升级',
    makingId: 8,
    docName: '江苏电网调度自动化投标文件',
    // 待审核（无人处理过）：首节点挂 admin 且可被申请人撤回
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '待审核',
        comment: '',
        handledAt: null
      },
      {
        nodeOrder: 2,
        node: '合规复审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '未开始',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-08-20 17:00:00',
    planDate: '2026-08-25',
    actualDate: null,
    reviewStatus: '待审核',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '',
    reviewSummary: '',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '张伟',
    finalReviewer: '',
    remark: '',
    createTime: '2026-08-20 17:00:00',
    updateTime: '2026-08-20 17:00:00'
  },
  {
    id: 11,
    biddingId: 12,
    biddingName: '大唐淮南电厂智慧安全管控平台',
    makingId: 9,
    docName: '大唐淮南智慧安全管控投标文件',
    // 已驳回且未审核通过：制作侧可整改后重新提交，审核列表给出「重新发起」入口
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '合规初审',
        role: '财务专员',
        reviewer: '周婷婷',
        reviewerId: 17,
        status: '通过',
        comment: '资质与财务材料齐全。',
        handledAt: '2026-08-11 10:20:00'
      },
      {
        nodeOrder: 2,
        node: '分公司复审',
        role: '分公司经理',
        reviewer: '李四',
        reviewerId: 3,
        status: '驳回',
        comment: '安全生产许可证已过期，须换证后重投。',
        handledAt: '2026-08-12 14:30:00'
      }
    ],
    reviewType: '合规审核',
    submitTime: '2026-08-10 09:00:00',
    planDate: '2026-08-14',
    actualDate: '2026-08-12',
    reviewStatus: '已驳回',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '不通过',
    missingList: '安全生产许可证已过期；缺少特种作业人员证书',
    reviewSummary: '合规材料存在过期证件，不具备投标条件。',
    attachments: [{ name: '合规审核意见书.pdf', size: 512 }],
    rejectReason: '安全生产许可证过期，必填项校验不通过',
    reReviewCount: 1,
    applicant: '赵敏敏',
    finalReviewer: '李四',
    remark: '',
    createTime: '2026-08-10 09:00:00',
    updateTime: '2026-08-12 14:30:00'
  },
  {
    id: 12,
    biddingId: 14,
    biddingName: '浙江海上风电场智能运维平台',
    makingId: 10,
    docName: '浙江海上风电智能运维投标文件',
    // 已撤回：无任何节点作出结论，故全节点重置为「未开始」、提交时间清空、不计重审次数
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '未开始',
        comment: '',
        handledAt: null
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '未开始',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '内部审核',
    submitTime: null,
    planDate: '2026-08-16',
    actualDate: null,
    reviewStatus: '已撤回',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '',
    reviewSummary: '',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '李娜',
    finalReviewer: '',
    remark: '发现报价表口径有误，申请人主动撤回',
    createTime: '2026-08-13 09:00:00',
    updateTime: '2026-08-13 10:00:00'
  },
  {
    id: 13,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    makingId: 11,
    docName: '国网山东功率预测投标文件',
    // 审核状态仍是「已通过」，不可重新发起
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '技术专家评审',
        role: '技术工程师',
        reviewer: '褚十五',
        reviewerId: 13,
        status: '通过',
        comment: '预测模型精度指标满足要求。',
        handledAt: '2026-07-19 15:00:00'
      },
      {
        nodeOrder: 2,
        node: '区公司终审',
        role: '区/片公司经理',
        reviewer: '冯十三',
        reviewerId: 10,
        status: '通过',
        comment: '同意，先行定稿。',
        handledAt: '2026-07-20 16:00:00'
      }
    ],
    reviewType: '专家评审',
    submitTime: '2026-07-18 09:00:00',
    planDate: '2026-07-22',
    actualDate: '2026-07-20',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '专家评审通过，技术指标满足招标要求。',
    attachments: [{ name: '功率预测专家评审记录.pdf', size: 704 }],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '王强',
    finalReviewer: '冯十三',
    remark: '招标方延期澄清，定稿以便后续调整',
    createTime: '2026-07-18 09:00:00',
    updateTime: '2026-07-22 09:30:00'
  },
  {
    id: 14,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    makingId: 12,
    docName: '张家口储能电站管理投标文件',
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '合规初审',
        role: '财务专员',
        reviewer: '孙丽丽',
        reviewerId: 16,
        status: '通过',
        comment: '资信材料与财务报表齐全。',
        handledAt: '2026-06-26 10:00:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '合规审核通过，审核通过。',
        handledAt: '2026-06-27 17:00:00'
      }
    ],
    reviewType: '合规审核',
    submitTime: '2026-06-25 09:00:00',
    planDate: '2026-06-29',
    actualDate: '2026-06-27',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '合规审核通过，全部资质在有效期内，审核通过。',
    attachments: [{ name: '储能电站合规审核意见书.pdf', size: 832 }],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '陈晨',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-06-25 09:00:00',
    updateTime: '2026-06-27 17:00:00'
  },
  // 以下三条同属制作记录 13（广东电网智能计量终端），演示「两轮驳回 + 第三轮通过」：
  // true（最新一轮已通过），故旧轮次行不会亮出「重新发起」入口
  {
    id: 15,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    makingId: 13,
    docName: '广东电网智能计量终端投标文件',
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '驳回',
        comment: '分项报价表格式不符，退回重做。',
        handledAt: '2026-06-01 16:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-06-01 09:00:00',
    planDate: '2026-06-03',
    actualDate: '2026-06-01',
    reviewStatus: '已驳回',
    formatCheckStatus: '不通过',
    formatIssues: '分项报价表未按招标文件格式；字体字号与模板不一致',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '格式问题较多，先按模板重排。',
    attachments: [],
    rejectReason: '格式校验不通过：分项报价表格式与模板不一致',
    reReviewCount: 0,
    applicant: '郑十',
    finalReviewer: '王五',
    remark: '',
    createTime: '2026-06-01 09:00:00',
    updateTime: '2026-06-01 16:00:00'
  },
  {
    id: 16,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    makingId: 13,
    docName: '广东电网智能计量终端投标文件',
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '通过',
        comment: '格式已修订。',
        handledAt: '2026-06-06 10:30:00'
      },
      {
        nodeOrder: 2,
        node: '技术专家评审',
        role: '技术工程师',
        reviewer: '钱十二',
        reviewerId: 9,
        status: '驳回',
        comment: '计量精度指标低于招标要求，须更换型号。',
        handledAt: '2026-06-08 15:10:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-06-05 09:00:00',
    planDate: '2026-06-09',
    actualDate: '2026-06-08',
    reviewStatus: '已驳回',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '不通过',
    missingList: '缺少计量精度检测报告',
    reviewSummary: '格式已达标，技术指标不满足，须更换终端型号。',
    attachments: [],
    rejectReason: '技术指标不满足招标要求，缺少计量精度检测报告',
    reReviewCount: 1,
    applicant: '郑十',
    finalReviewer: '钱十二',
    remark: '',
    createTime: '2026-06-05 09:00:00',
    updateTime: '2026-06-08 15:10:00'
  },
  {
    id: 17,
    biddingId: 18,
    biddingName: '广东电网智能计量终端采购项目',
    makingId: 13,
    docName: '广东电网智能计量终端投标文件',
    reviewVersion: 3,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '通过',
        comment: '型号已更换，格式无问题。',
        handledAt: '2026-06-18 10:00:00'
      },
      {
        nodeOrder: 2,
        node: '技术专家评审',
        role: '技术工程师',
        reviewer: '钱十二',
        reviewerId: 9,
        status: '通过',
        comment: '新型号精度达标，检测报告已附。',
        handledAt: '2026-06-19 14:00:00'
      },
      {
        nodeOrder: 3,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '两轮整改到位，审核通过。',
        handledAt: '2026-06-20 17:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-06-17 09:00:00',
    planDate: '2026-06-21',
    actualDate: '2026-06-20',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '两轮整改后格式与技术指标均达标，审核通过。',
    attachments: [{ name: '智能计量终端审核意见书V3.pdf', size: 960 }],
    rejectReason: '',
    reReviewCount: 2,
    applicant: '郑十',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-06-17 09:00:00',
    updateTime: '2026-06-20 17:00:00'
  },
  {
    id: 18,
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    makingId: 14,
    docName: '中广核辐射监测数据平台投标文件',
    // 专家评审在途，末节点挂 admin：「待本人审核」视图的第三条样本
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '技术专家评审',
        role: '技术工程师',
        reviewer: '褚十五',
        reviewerId: 13,
        status: '通过',
        comment: '监测算法与数据链路设计可行。',
        handledAt: '2026-08-26 15:00:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '待审核',
        comment: '',
        handledAt: null
      }
    ],
    reviewType: '专家评审',
    submitTime: '2026-08-25 17:00:00',
    planDate: '2026-08-30',
    actualDate: null,
    reviewStatus: '审核中',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '专家意见：监测算法与数据链路设计可行。',
    attachments: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '孙七',
    finalReviewer: '',
    remark: '',
    createTime: '2026-08-25 17:00:00',
    updateTime: '2026-08-26 15:00:00'
  },
  {
    id: 19,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    makingId: 15,
    docName: '三峡陆上风电集控中心投标文件（商务卷）',
    // 同项目内制作记录 16（技术卷）从未提交审核，两者删除权限不同，
    // 用于对照已通过审核与未提交审核的记录
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '商务卷报价与资信材料齐全。',
        handledAt: '2026-06-07 11:00:00'
      },
      {
        nodeOrder: 2,
        node: '分公司终审',
        role: '分公司经理',
        reviewer: '孙七',
        reviewerId: 6,
        status: '通过',
        comment: '同意审核通过。',
        handledAt: '2026-06-08 17:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-06-06 09:00:00',
    planDate: '2026-06-10',
    actualDate: '2026-06-08',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '商务卷审核通过，审核通过。',
    attachments: [{ name: '陆上风电商务卷审核意见书.pdf', size: 768 }],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '李娜',
    finalReviewer: '孙七',
    remark: '',
    createTime: '2026-06-06 09:00:00',
    updateTime: '2026-06-08 17:00:00'
  },
  {
    id: 20,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    makingId: 17,
    docName: '国电投上海分布式光伏运维投标文件',
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '王五',
        reviewerId: 4,
        status: '通过',
        comment: '运维方案与人员配置满足要求。',
        handledAt: '2026-05-29 10:30:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '同意审核通过，准备投标。',
        handledAt: '2026-05-30 16:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-05-28 09:00:00',
    planDate: '2026-06-01',
    actualDate: '2026-05-30',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '审核通过，审核通过，已按此版本投标并中标。',
    attachments: [{ name: '分布式光伏运维审核意见书.pdf', size: 704 }],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '张伟',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-05-28 09:00:00',
    updateTime: '2026-05-30 16:00:00'
  },
  {
    id: 21,
    biddingId: 35,
    biddingName: '轨道交通智能运维平台升级-03',
    makingId: 18,
    docName: '轨道交通智能运维平台升级投标文件',
    reviewVersion: 1,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '驳回',
        comment: '缺少地铁行业类似项目业绩，退回补充。',
        handledAt: '2026-07-27 15:30:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-27 09:00:00',
    planDate: '2026-07-29',
    actualDate: '2026-07-27',
    reviewStatus: '已驳回',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '不通过',
    missingList: '缺少轨道交通行业类似项目业绩证明',
    reviewSummary: '格式无问题，业绩材料须补齐。',
    attachments: [],
    rejectReason: '必填项校验不通过：缺少轨道交通行业类似项目业绩证明',
    reReviewCount: 0,
    applicant: '陈晨',
    finalReviewer: '赵六',
    remark: '',
    createTime: '2026-07-27 09:00:00',
    updateTime: '2026-07-27 15:30:00'
  },
  {
    id: 22,
    biddingId: 35,
    biddingName: '轨道交通智能运维平台升级-03',
    makingId: 18,
    docName: '轨道交通智能运维平台升级投标文件',
    reviewVersion: 2,
    reviewFlow: [
      {
        nodeOrder: 1,
        node: '部门初审',
        role: '部门经理',
        reviewer: '赵六',
        reviewerId: 5,
        status: '通过',
        comment: '业绩材料已补齐。',
        handledAt: '2026-08-01 10:00:00'
      },
      {
        nodeOrder: 2,
        node: '总经理终审',
        role: '总经理',
        reviewer: '超级管理员',
        reviewerId: 1,
        status: '通过',
        comment: '同意审核通过。',
        handledAt: '2026-08-02 17:00:00'
      }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-31 09:00:00',
    planDate: '2026-08-04',
    actualDate: '2026-08-02',
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    reviewSummary: '业绩材料补齐后审核通过，审核通过。',
    attachments: [{ name: '轨道交通智能运维审核意见书V2.pdf', size: 736 }],
    rejectReason: '',
    reReviewCount: 1,
    applicant: '陈晨',
    finalReviewer: '超级管理员',
    remark: '',
    createTime: '2026-07-31 09:00:00',
    updateTime: '2026-08-02 17:00:00'
  }
]
