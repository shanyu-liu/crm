// @ts-nocheck
/**
 * 审计操作日志种子数据（演示用）
 * - 覆盖 update/delete/status/assign/action 五种操作类型
 * - 覆盖多个实体：商机、成本测算、跟进记录、爬虫平台、数据字典、客户
 * - 直接构造 changes（不经 diffFields），避免依赖各实体字段标签的注册顺序
 * - entityId 对应各模块 mock 中真实存在的记录，保证抽屉能按记录过滤到数据
 *
 * 关于 create：**新增日志一律不写在这里**，由 auditBaseline 从业务记录自身派生（带字段快照）。
 * 手写 create 种子与基线派生并存时，同一种「新增」会出现两种长相——种子只有一行摘要、
 * 基线有内容表，同一个抽屉里前后两条形态不一。
 *
 * 仅 4 条 create 例外，均已补手写 snapshot 对齐基线形态，各自在原处注明了为何基线接不了：
 * - id=6 / id=8 opportunityCost：normalize 把所有种子商机的 costEstimations 兜底成空数组，基线派生数为 0
 * - id=27 biddingCompetitor（biddingId=1）：mockCompetitors 里没有 biddingId=1 的记录，基线遍历不到
 * - id=32 biddingCompetitor（biddingId=6）：同 entityId 有 id=33 删除日志，该 spec 带 yieldOnAnyLog 会整体让位
 *
 * 供 auditLog.ts 在初始化时填充 auditLogs，nextAuditId 接续种子最大 id。
 *
 * id 段说明：1-93 为早期分批种子；100-142 于 2026-08-20 补齐，
 * 用于加密核心记录（商机1/8、客户2、合同1、招投标1 等）的操作时间线，
 * 并覆盖更多操作人与动作类型，让操作日志抽屉演示更饱满。
 */

const ACTION_LABELS = {
  create: '新增',
  update: '编辑',
  delete: '删除',
  status: '状态变更',
  assign: '分配',
  action: '操作'
}

/**
 * 把「字段中文名 → 值」的简写对象展开成单侧快照 changes
 * 新增落在变更后列、删除落在变更前列，与运行时 snapshotFields 的形态一致
 * @param {Object} map 字段中文名 → 展示值
 * @param {'after'|'before'} side after=新增 / before=删除
 */
function snapshot(map, side = 'after') {
  return Object.entries(map).map(([label, value], i) => ({
    // 种子不参与差异计算，field 仅作 key 用，取序号即可
    field: `f${i}`,
    label,
    before: side === 'before' ? String(value) : '',
    after: side === 'after' ? String(value) : ''
  }))
}

/**
 * 构造一条种子日志（补齐 actionLabel，changes 缺省为空数组）
 * @param extra.changes 字段级明细（前后对比）
 * @param extra.snapshot 单侧快照简写（新增/删除用），与 changes 二选一
 * @param extra.summary 一句话摘要
 */
function log(id, entityType, entityId, entityName, action, operator, createTime, extra = {}) {
  return {
    id,
    entityType,
    entityId,
    entityName,
    action,
    actionLabel: ACTION_LABELS[action],
    operator,
    changes:
      extra.changes ||
      (extra.snapshot ? snapshot(extra.snapshot, action === 'delete' ? 'before' : 'after') : []),
    summary: extra.summary || '',
    createTime
  }
}

// 种子日志：按 id 正序声明，getAuditLogsMock 查询时统一按 id 倒序重排（最新在前）
export const SEED_AUDIT_LOGS = [
  // ---------- 商机 opportunity ----------
  // 注：商机 1/2/5 的「新增」日志已移除，由 auditBaseline 从商机记录自身派生（带字段快照）。
  // 手写 create 种子与基线派生并存时，同一种操作会出现两种长相——种子只有摘要、基线有快照
  log(
    2,
    'opportunity',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'update',
    '超级管理员',
    '2026-06-20 15:00:00',
    {
      changes: [
        { field: 'budget', label: '预算金额(万元)', before: '800', after: '920' },
        { field: 'stage', label: '商机状态', before: '跟进中', after: '谈判中' }
      ]
    }
  ),
  log(
    3,
    'opportunity',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'status',
    '超级管理员',
    '2026-06-20 16:00:00',
    {
      summary: '状态由「跟进中」调整为「谈判中」'
    }
  ),
  log(
    4,
    'opportunity',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'assign',
    '超级管理员',
    '2026-06-15 09:30:00',
    {
      summary: '分配负责人为「张伟」'
    }
  ),
  // 注：商机 8 的「转为招投标项目」原为 id=5，因语义上须排在 id=106「转谈判中」之后，
  // 而抽屉按 id 倒序，故改用文件末尾的 id=143，见本文件结尾
  // ---------- 成本测算 opportunityCost ----------
  // 这两条 create 不能交给基线：opportunityCost 基线读的是商机的 costEstimations 数组，
  // 而 normalize 把所有种子商机的该数组兜底成空（见 opportunity.ts 的 costEstimations 兜底），
  // 基线对种子数据恒派生 0 条。故保留手写，并按基线口径补上字段快照。
  // 将来若给种子商机补了 costEstimations，基线就会开始派生，但该 spec 带 yieldOnAnyLog：
  // 只要这里还留着商机 1 / 8 的任一条日志（含下面 id=7 的 update），基线对这两个 entityId
  // 就整体让位，不会重复。补种到其它商机则由基线正常派生，无需在此登记
  log(
    6,
    'opportunityCost',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'create',
    '超级管理员',
    '2026-06-10 14:00:00',
    {
      summary: '发起成本测算 V1：成本测算V1.xlsx',
      snapshot: {
        测算版本: 'V1',
        文件名称: '成本测算V1.xlsx',
        上传人: '超级管理员',
        上传时间: '2026-06-10 14:00:00'
      }
    }
  ),
  log(
    7,
    'opportunityCost',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'update',
    '李娜',
    '2026-06-18 11:30:00',
    {
      summary: '重新测算 V2：成本测算-修订版.xlsx'
    }
  ),
  log(
    8,
    'opportunityCost',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'create',
    '超级管理员',
    '2026-06-25 10:00:00',
    {
      summary: '发起成本测算 V1：含硬件采集设备.xlsx',
      snapshot: {
        测算版本: 'V1',
        文件名称: '含硬件采集设备.xlsx',
        上传人: '超级管理员',
        上传时间: '2026-06-25 10:00:00'
      }
    }
  ),
  // ---------- 跟进记录 opportunityFollow ----------
  log(
    9,
    'opportunityFollow',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'action',
    '超级管理员',
    '2026-05-15 09:10:00',
    {
      summary: '电话跟进：首次电话沟通，了解客户初步预算和采购时间线'
    }
  ),
  log(
    10,
    'opportunityFollow',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'action',
    '超级管理员',
    '2026-06-20 15:20:00',
    {
      summary: '面谈跟进：与客户技术负责人深入沟通需求，确认平台核心…'
    }
  ),
  log(
    11,
    'opportunityFollow',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'action',
    '王强',
    '2026-06-27 16:10:00',
    {
      summary: '面谈跟进：与南网技术部确认监测点位与硬件选型，客户认…'
    }
  ),
  // ---------- 爬虫平台 crawlerPlatform ----------
  log(
    13,
    'crawlerPlatform',
    1,
    '中国招标投标公共服务平台',
    'update',
    '超级管理员',
    '2026-06-20 15:00:00',
    {
      changes: [
        {
          field: 'keywords',
          label: '采集关键词',
          before: '智慧城市,数字化平台',
          after: '智慧城市,数字化平台,大数据'
        },
        { field: 'crawlTimes', label: '采集时间', before: '01:00', after: '02:00、08:00、14:00' }
      ]
    }
  ),
  log(
    14,
    'crawlerPlatform',
    3,
    '江苏省公共资源交易中心',
    'status',
    '超级管理员',
    '2026-06-10 16:00:00',
    {
      summary: '平台状态变更为「停用」'
    }
  ),
  log(
    15,
    'crawlerPlatform',
    7,
    '中国华能集团招标平台',
    'delete',
    '超级管理员',
    '2026-06-15 16:30:00',
    {
      summary: '删除爬虫平台「中国华能集团招标平台」'
    }
  ),
  // 定时任务 scheduledTask 种子（原 id 16/17/18）已移除：该模块的 mock/接口已下线，
  // entityType 未登记在 src/config/auditEntities.ts，界面也无查看入口，属查不到宿主的孤儿数据
  // 数据字典 dictDefinition 种子（原 id 20/21/93，对象为项目类型/商机来源/客户小类）已随早期分类字典删除一并移除
  // ---------- 客户 customer ----------
  log(22, 'customer', 2, '中石化华东分公司', 'update', '张伟', '2026-06-22 11:00:00', {
    changes: [
      { field: 'customerStatus', label: '客户状态', before: '潜在客户', after: '合作客户' },
      { field: 'industryLine', label: '行业线', before: '空', after: '能源石化' }
    ]
  }),
  log(23, 'customer', 2, '中石化华东分公司', 'assign', '超级管理员', '2026-06-23 09:00:00', {
    summary: '分配负责人为「李娜」'
  }),
  // ---------- 招标文件 biddingDocument（entityId=招投标项目 id） ----------
  log(
    24,
    'biddingDocument',
    1,
    '国网江苏电力智能巡检系统采购',
    'action',
    '超级管理员',
    '2026-07-01 09:20:00',
    {
      summary: '上传招标公告「国网江苏智能巡检-招标公告.pdf」'
    }
  ),
  log(
    25,
    'biddingDocument',
    1,
    '国网江苏电力智能巡检系统采购',
    'action',
    '李娜',
    '2026-07-03 14:40:00',
    {
      summary: '上传招标文件「国网江苏智能巡检-招标文件.pdf」'
    }
  ),
  // ---------- 投标结果 biddingResult（entityId=招投标项目 id） ----------
  // 原挂 bidding id=1：该项目 stage=2（编标中）且被 VOID_BIDDING_IDS 置为「项目作废」、result 为 null，
  // 既无投标结果也无竞对/复盘数据，改挂 id=8「扬州港智慧港口调度系统」（stage=5 result=1 已中标，
  // 竞对表有两条真实记录），时间锚定其 openTime 2026-05-29 09:30
  // 措辞与 saveResultMock 的 resultText 一致（「中标」而非项目状态名「已中标」）
  log(
    26,
    'biddingResult',
    8,
    '扬州港智慧港口调度系统',
    'action',
    '超级管理员',
    '2026-05-29 15:00:00',
    {
      summary: '登记投标结果为「中标」'
    }
  ),
  // ---------- 开标复盘 biddingReview（entityId=招投标项目 id） ----------
  // 原 id=28（登记开标质疑）与 id=29（新增投标复盘）已移除：biddingReview 基线的 records()
  // 已覆盖 mockChallenges + mockReviews，biddingId=8 两侧都有真实记录，派生结果比种子更准
  // （取记录自身的复盘名与负责人）。该 spec 带 yieldOnAnyLog，留任一条种子都会让整个
  // entityId=8 的基线让位，反而比其它项目少内容

  // ========== 2026-07-21 补齐：各列表操作日志缺口（竞对/合同/拜访/组织/权限/招投标/资信/字典等）==========
  // ---------- 竞对信息 biddingCompetitor（entityId=招投标项目 id）----------
  // 原 id=30/31（biddingId=3 的两条竞对）已移除：mockCompetitors 里 biddingId=3 有两条真实记录，
  // 基线按项目 openTime 锚定时间即可等价派生，且带字段快照
  // id=27 必须保留：该 spec 的 id 取的是 c.biddingId，而 mockCompetitors 里只有
  // biddingId=3/6/8/15/16/18/27/28/29，**没有 biddingId=1** 的竞对记录，
  // 基线遍历不到这条、派生数为 0，删掉这条日志就永久消失（不是形态问题而是数据缺失）
  log(
    27,
    'biddingCompetitor',
    1,
    '国网江苏电力智能巡检系统采购',
    'create',
    '王强',
    '2026-07-27 10:30:00',
    {
      summary: '新增竞争对手「江苏XX科技有限公司」',
      snapshot: {
        投标公司: '江苏XX科技有限公司',
        '报价(万元)': '2380',
        得分: '86',
        排名: '2',
        是否中标: '否',
        备注: '商务分接近'
      }
    }
  ),
  // id=32 必须保留：同 entityId 还有下面 id=33 的删除日志，而该 spec 带 yieldOnAnyLog，
  // 只要留着任一条种子基线就整体让位；此处按基线口径补齐字段快照，避免与其它项目两种长相
  log(
    32,
    'biddingCompetitor',
    6,
    '无锡市国土空间规划一张图平台',
    'create',
    '李娜',
    '2026-06-22 14:10:00',
    {
      summary: '新增竞争对手「中测新图智能测绘有限公司」',
      snapshot: {
        投标公司: '中测新图智能测绘有限公司',
        '报价(万元)': '355',
        得分: '89',
        排名: '1',
        是否中标: '是',
        备注: '技术分领先'
      }
    }
  ),
  log(
    33,
    'biddingCompetitor',
    6,
    '无锡市国土空间规划一张图平台',
    'delete',
    '李娜',
    '2026-06-25 09:30:00',
    { summary: '删除竞争对手「泰瑞数创科技有限公司」' }
  ),
  // ---------- 合同 contract（列表页用 id、归档页用 contractId，同一套合同 id）----------
  log(
    35,
    'contract',
    1,
    '中石化华东智慧管网数字化服务框架合同',
    'update',
    '张伟',
    '2026-06-28 11:00:00',
    {
      changes: [
        { field: 'amount', label: '合同总金额(元)', before: '8200000', after: '8500000' },
        { field: 'status', label: '合同状态', before: '审批中', after: '审批通过' }
      ]
    }
  ),
  log(
    37,
    'contract',
    3,
    '南方电网广东配网自动化建设框架合同',
    'status',
    '超级管理员',
    '2026-07-01 10:00:00',
    { summary: '合同状态变更为「审批通过」' }
  ),
  log(
    38,
    'contract',
    7,
    '中石化华东智慧管网运维范围补充协议',
    'action',
    '张伟',
    '2026-07-05 16:20:00',
    { summary: '合同归档：中石化华东智慧管网运维范围补充协议' }
  ),
  log(
    39,
    'contract',
    13,
    '国网浙江电力调度系统改造订单合同',
    'action',
    '李娜',
    '2026-07-08 14:40:00',
    { summary: '合同归档：国网浙江电力调度系统改造订单合同' }
  ),
  // ---------- 拜访 visit ----------
  // 时间须晚于拜访 id=3 的 createTime(2026-07-05 15:00)
  log(42, 'visit', 3, '陕西延长石油集团', 'update', '张伟', '2026-07-07 15:00:00', {
    changes: [{ field: 'result', label: '拜访结果', before: '待跟进', after: '已达成合作意向' }]
  }),
  // ---------- 组织-部门 department ----------
  log(44, 'department', 2, '北京分公司', 'update', '超级管理员', '2026-06-10 14:20:00', {
    changes: [{ field: 'leaderName', label: '负责人', before: '空', after: '张伟' }]
  }),
  // ---------- 组织-岗位 position ----------
  log(48, 'position', 3, '部门经理', 'update', '超级管理员', '2026-06-15 11:00:00', {
    changes: [{ field: 'remark', label: '备注', before: '空', after: '负责部门日常管理' }]
  }),
  // ---------- 组织-用户 user（用户表 id 跳过 2）----------
  log(49, 'user', 1, '管理员', 'update', '超级管理员', '2026-06-01 08:30:00', {
    // after 必须落在 mockUsers id=1 的现值 phone:'13800138000'
    changes: [{ field: 'phone', label: '手机号', before: '13900139000', after: '13800138000' }]
  }),
  log(51, 'user', 4, '王五', 'status', '超级管理员', '2026-06-18 16:00:00', {
    summary: '用户「王五」状态变更为「启用」'
  }),
  // ---------- 权限-角色 role ----------
  log(52, 'role', 1, '系统管理员', 'update', '超级管理员', '2026-06-05 09:40:00', {
    summary: '更新角色「系统管理员」的菜单权限'
  }),
  log(54, 'role', 3, '分公司管理员', 'assign', '超级管理员', '2026-06-20 15:30:00', {
    summary: '为角色「分公司管理员」分配数据权限'
  }),
  // ---------- 权限-菜单 menu ----------
  log(56, 'menu', 2, '报表中心', 'update', '超级管理员', '2026-06-12 10:20:00', {
    // after 必须与 mockMenus 里 id=2 的现值 orderNum:2 一致，否则日志与记录自相矛盾
    changes: [{ field: 'orderNum', label: '显示排序', before: '1', after: '2' }]
  }),
  log(57, 'menu', 8, '组织管理', 'status', '超级管理员', '2026-06-22 11:15:00', {
    summary: '菜单「组织管理」状态变更为「显示」'
  }),
  // ---------- 招投标基本信息 bidding（列表页与详情基本信息 Tab 共用，entityId=项目 id）----------
  log(59, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'update', '李娜', '2026-07-02 10:30:00', {
    changes: [
      // after 必须落在 mockBiddings id=1 的现值 budget:480 / bidDeadline:'2026-07-25 17:00:00'
      { field: 'budget', label: '项目预算(万元)', before: '420', after: '480' },
      {
        field: 'bidDeadline',
        label: '投标截止时间',
        before: '2026-07-20 17:00:00',
        after: '2026-07-25 17:00:00'
      }
    ]
  }),
  // 「已开标」不在投标状态枚举内（见 views/bidding/list/constants.ts），改为枚举内的前置态「已投标」，
  // 由 id=122 的结果登记接续到 mockBiddings id=3 的派生现值「已中标」(stage:5 + result:1)
  log(61, 'bidding', 3, '苏州园区智慧安防项目', 'status', '王强', '2026-06-30 16:20:00', {
    summary: '项目阶段推进为「已投标」'
  }),
  // ---------- 投标费用 biddingFee ----------
  // 「已支付」不是费用状态的正式文案（见 views/bidding/fee/index.vue 的 FEE_STATUS），
  // 且须落在 mockFees id=1 的现值 status:'已缴纳'
  log(
    63,
    'biddingFee',
    1,
    '国网江苏电力智能巡检系统采购-投标保证金',
    'status',
    '超级管理员',
    '2026-07-02 10:00:00',
    { summary: '费用状态变更为「已缴纳」' }
  ),
  // mockFees id=3 种子 status:'待缴纳' 同样被 FEE_STATUS_MIGRATE 迁成「已缴纳」，须落在迁移后的值上
  log(
    65,
    'biddingFee',
    3,
    '苏州园区智慧安防项目-投标代理费',
    'status',
    '张伟',
    '2026-07-03 15:00:00',
    { summary: '费用状态变更为「已缴纳」' }
  ),
  // ---------- 招标材料 biddingMaterial（entityId=材料记录 id）----------
  log(
    68,
    'biddingMaterial',
    3,
    '项目负责人及技术人员证书',
    'delete',
    '王强',
    '2026-07-01 11:00:00',
    { summary: '删除标书材料「项目负责人及技术人员证书」' }
  ),
  // ---------- 企业资信-基础信息 creditBasic（各子表 id 独立）----------
  log(70, 'creditBasic', 2, '华能能源科技有限公司', 'update', '李娜', '2026-06-10 11:30:00', {
    changes: [
      { field: 'registerCapital', label: '注册资本', before: '5000万元', after: '8000万元' }
    ]
  }),
  // ---------- 企业资信-财务信息（并入基础信息，记为 creditBasic 更新）----------
  log(72, 'creditBasic', 1, '华能建设工程集团有限公司', 'update', '李娜', '2026-05-18 14:00:00', {
    summary: '更新财务信息「华能建设工程集团有限公司」'
  }),
  log(73, 'creditBasic', 1, '华能建设工程集团有限公司', 'update', '李娜', '2026-06-12 15:20:00', {
    changes: [{ field: 'finances', label: '财务信息', before: '12亿元', after: '13.5亿元' }]
  }),
  // ---------- 企业资信-资质证照 creditLicense ----------
  log(77, 'creditLicense', 2, '营业执照', 'update', '李娜', '2026-06-15 14:30:00', {
    changes: [{ field: 'validEnd', label: '有效期止', before: '2026-12-31', after: '2027-12-31' }]
  }),
  // ---------- 商机 opportunity 部分补齐（原仅覆盖 id 1、8）----------
  // 时间须晚于商机 id=3 的 createTime(2026-06-18 08:45)，否则「编辑」早于「新增」时间线倒流
  log(
    83,
    'opportunity',
    3,
    '苏州工业园区科技有限公司-支撑型项目-智慧园区平台运维驻场',
    'update',
    '李娜',
    '2026-06-22 15:00:00',
    {
      // 原值「初步接触/方案沟通」不在 STAGE_OPTIONS 枚举内（历史枚举残留），
      // 改为合法值且 after 落在 mockOpportunities id=3 的现值 stage:1「待跟进」
      changes: [{ field: 'stage', label: '商机状态', before: '跟进中', after: '待跟进' }]
    }
  ),
  // 时间须晚于商机 id=4 的 createTime(2026-06-20 09:00)
  log(
    84,
    'opportunity',
    4,
    '华能集团山东发电公司-紧密型项目-火电厂智能运维系统建设',
    'assign',
    '超级管理员',
    '2026-06-22 10:00:00',
    { summary: '分配负责人为「王强」' }
  ),
  // ---------- 客户 customer 部分补齐（原仅覆盖 id 2）----------
  log(87, 'customer', 3, '国家电网江苏电力公司', 'update', '李娜', '2026-06-11 11:20:00', {
    changes: [{ field: 'customerGrade', label: '客户等级', before: 'B', after: 'A' }]
  }),
  log(
    88,
    'customer',
    4,
    '苏州工业园区科技有限公司',
    'assign',
    '超级管理员',
    '2026-06-13 15:40:00',
    { summary: '分配负责人为「王强」' }
  ),
  // ---------- 爬虫平台 crawlerPlatform 补齐（原覆盖 1、3、7）----------
  // 定时任务 scheduledTask 种子（原 id 90/91）已随 16/17/18 一并移除，原因见上文

  // ========== 2026-08-20 补齐：丰富演示数据量（加密核心记录的操作时间线 + 覆盖更多操作人/动作）==========
  // ---------- 商机 opportunity 1 时间线加密 ----------
  log(
    100,
    'opportunity',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'update',
    '李娜',
    '2026-06-25 10:15:00',
    {
      changes: [
        { field: 'contactPerson', label: '联系人', before: '王工', after: '王建国' },
        { field: 'contactPhone', label: '联系电话', before: '13800001111', after: '13800002222' }
      ]
    }
  ),
  log(
    101,
    'opportunity',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'update',
    '超级管理员',
    '2026-07-02 14:30:00',
    {
      changes: [
        // after 必须落在 mockOpportunities id=1 的现值 budget:850 上，否则日志与商机详情自相矛盾
        { field: 'budget', label: '预算金额(万元)', before: '920', after: '850' },
        {
          field: 'expectedSignDate',
          label: '预计签约时间',
          before: '2026-08-30',
          after: '2026-09-15'
        }
      ]
    }
  ),
  // 原 id=102 声称「状态由谈判中调整为赢单」已移除：mockOpportunities id=1 的现值 stage:3 是「谈判中」，
  // 商机记录上也没有任何赢单标记字段，该条会与商机详情同屏矛盾（且「赢单」不是 STAGE_OPTIONS 的正式文案，正式为「已赢单」）
  log(
    103,
    'opportunity',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'action',
    '超级管理员',
    '2026-07-11 09:00:00',
    {
      summary: '关联已生效合同「中石化华东智慧管网数字化服务框架合同」'
    }
  ),
  // ---------- 商机 opportunity 8 时间线加密 ----------
  log(
    104,
    'opportunity',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'update',
    '张伟',
    '2026-06-20 11:20:00',
    {
      // 「方案沟通」不在 STAGE_OPTIONS 枚举内，与 id=106 串成 待跟进→跟进中→谈判中 的合法链路
      changes: [{ field: 'stage', label: '商机状态', before: '待跟进', after: '跟进中' }]
    }
  ),
  log(
    105,
    'opportunity',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'update',
    '张伟',
    '2026-06-25 15:00:00',
    {
      changes: [
        // after 必须落在 mockOpportunities id=8 的现值 budget:1350
        { field: 'budget', label: '预算金额(万元)', before: '1200', after: '1350' },
        { field: 'competitorInfo', label: '竞争对手', before: '空', after: '广东XX智能科技' }
      ]
    }
  ),
  log(
    106,
    'opportunity',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'status',
    '超级管理员',
    '2026-06-28 10:00:00',
    {
      summary: '状态由「跟进中」调整为「谈判中」'
    }
  ),
  // ---------- 客户 customer 2 时间线加密 ----------
  log(107, 'customer', 2, '中石化华东分公司', 'update', '李娜', '2026-06-25 09:30:00', {
    changes: [
      {
        field: 'contactAddress',
        label: '联系地址',
        before: '南京市鼓楼区',
        after: '南京市建邺区江东中路'
      },
      { field: 'customerGrade', label: '客户等级', before: 'B', after: 'A' }
    ]
  }),
  log(108, 'customer', 2, '中石化华东分公司', 'action', '张伟', '2026-06-26 14:00:00', {
    summary: '新增关键人「刘总（采购部部长）」'
  }),
  log(109, 'customer', 2, '中石化华东分公司', 'update', '李娜', '2026-07-05 11:15:00', {
    // mockCustomers id=2 的现值 remark 为空串，故方向反过来（清空备注），否则日志与客户详情矛盾
    changes: [
      { field: 'remark', label: '备注', before: '重点战略客户，季度需回访一次', after: '空' }
    ]
  }),
  // ---------- 客户 customer 1/3/4 补齐 ----------
  log(110, 'customer', 1, '中石化集团有限公司', 'update', '超级管理员', '2026-06-20 10:00:00', {
    changes: [{ field: 'customerStatus', label: '客户状态', before: '潜在客户', after: '合作客户' }]
  }),
  log(111, 'customer', 3, '国家电网江苏电力公司', 'assign', '超级管理员', '2026-06-28 15:30:00', {
    summary: '分配负责人为「李娜」'
  }),
  log(112, 'customer', 4, '苏州工业园区科技有限公司', 'update', '王强', '2026-07-01 09:40:00', {
    changes: [{ field: 'industryLine', label: '行业线', before: '空', after: '智慧园区' }]
  }),
  // ---------- 合同 contract 时间线加密 ----------
  log(
    113,
    'contract',
    1,
    '中石化华东智慧管网数字化服务框架合同',
    'action',
    '张伟',
    '2026-07-02 10:20:00',
    {
      summary: '提交合同审批'
    }
  ),
  log(
    114,
    'contract',
    1,
    '中石化华东智慧管网数字化服务框架合同',
    'action',
    '超级管理员',
    '2026-07-04 16:00:00',
    {
      summary: '合同审批通过'
    }
  ),
  log(
    115,
    'contract',
    2,
    '国网江苏电力营销系统升级订单合同',
    'update',
    '李娜',
    '2026-07-06 11:30:00',
    {
      // after 必须落在 mockContracts id=2 的现值 amount:6200000（单位：元）
      changes: [{ field: 'amount', label: '合同总金额(元)', before: '4800000', after: '6200000' }]
    }
  ),
  log(
    116,
    'contract',
    3,
    '南方电网广东配网自动化建设框架合同',
    'action',
    '张伟',
    '2026-07-10 14:20:00',
    {
      summary: '合同归档：南方电网广东配网自动化建设框架合同'
    }
  ),
  // ---------- 招投标 bidding 1 时间线加密 ----------
  log(117, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'update', '李娜', '2026-07-05 09:30:00', {
    changes: [
      { field: 'agentCompany', label: '招标代理机构', before: '空', after: '江苏招标咨询有限公司' }
    ]
  }),
  log(
    118,
    'bidding',
    1,
    '国网江苏电力智能巡检系统采购',
    'assign',
    '超级管理员',
    '2026-07-06 10:00:00',
    {
      summary: '分配二次负责人为「王强」'
    }
  ),
  // 「投标中」「已开标」都不在投标状态枚举内。mockBiddings id=1 被 VOID_BIDDING_IDS 置为
  // 「项目作废」，作废前状态是 stage:2 派生的「编标中」，故两条串成 编标中 → 项目作废
  log(119, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'status', '李娜', '2026-07-20 15:00:00', {
    summary: '项目阶段推进为「编标中」'
  }),
  log(
    120,
    'bidding',
    1,
    '国网江苏电力智能巡检系统采购',
    'status',
    '超级管理员',
    '2026-07-26 09:30:00',
    {
      summary: '项目状态变更为「项目作废」'
    }
  ),
  // ---------- 招投标 bidding 2/3 补齐 ----------
  log(121, 'bidding', 2, '中石化华东智慧管网数字化项目', 'update', '张伟', '2026-06-20 10:40:00', {
    // after 必须落在 mockBiddings id=2 的现值 budget:850
    changes: [{ field: 'budget', label: '项目预算(万元)', before: '900', after: '850' }]
  }),
  log(122, 'bidding', 3, '苏州园区智慧安防项目', 'action', '王强', '2026-07-02 11:00:00', {
    // mockBiddings id=3 的 result:1 派生为「已中标」，原文案「未中标」与项目详情矛盾。
    // 措辞与 saveResultMock 一致（「中标」而非项目状态名），避免同一事件在项目日志与
    // 开标结果日志两个抽屉里说法不一
    summary: '登记投标结果为「中标」'
  }),
  // ---------- 跟进记录 opportunityFollow 补齐 ----------
  log(
    123,
    'opportunityFollow',
    1,
    '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    'action',
    '李娜',
    '2026-07-01 10:30:00',
    {
      summary: '邮件跟进：发送产品方案与报价单，等待客户内部评审反馈'
    }
  ),
  // 原挂 opp id=2/3：这两个商机在 mockFollows 里没有任何跟进记录（冲突 1 是待处理态，
  // 不会有记录合并进来），日志声称做了跟进而跟进时间轴为空。改挂真有跟进记录的 id=7/10，
  // 跟进方式与时间对齐 mockFollows id=6/7
  log(
    124,
    'opportunityFollow',
    7,
    '工商银行江苏省分行-紧密型项目-数据中台一期建设',
    'action',
    '王强',
    '2026-06-26 11:00:00',
    {
      summary: '邮件跟进：发送数据中台一期建设方案与成本测算说明'
    }
  ),
  log(
    125,
    'opportunityFollow',
    10,
    '中石化胜利油田分公司-紧密型项目-油田生产数字化改造',
    'action',
    '李娜',
    '2026-06-15 15:00:00',
    {
      summary: '面谈跟进：现场确认数字化改造范围，成本测算已通过审批'
    }
  ),
  // ---------- 拜访 visit 补齐 ----------
  log(126, 'visit', 1, '中石化华东分公司', 'update', '超级管理员', '2026-06-20 09:00:00', {
    changes: [{ field: 'result', label: '拜访结果', before: '待跟进', after: '已明确采购意向' }]
  }),
  // ---------- 投标费用 biddingFee 补齐 ----------
  // 「已支付」非正式文案，且须落在 mockFees id=2 的现值 status:'已核销'
  log(
    129,
    'biddingFee',
    2,
    '国网江苏电力智能巡检系统采购-投标报名费',
    'status',
    '超级管理员',
    '2026-07-03 10:00:00',
    { summary: '费用状态变更为「已核销」' }
  ),
  log(
    131,
    'biddingFee',
    1,
    '国网江苏电力智能巡检系统采购-投标保证金',
    'action',
    '张伟',
    '2026-08-01 10:00:00',
    { summary: '申请保证金退还' }
  ),
  // ---------- 企业资信 creditBasic 补齐 ----------
  log(132, 'creditBasic', 2, '华能能源科技有限公司', 'update', '李娜', '2026-06-20 11:00:00', {
    changes: [{ field: 'legalPerson', label: '法定代表人', before: '空', after: '陈明' }]
  }),
  // ---------- 标书材料 biddingMaterial 补齐 ----------
  // 原 137「借阅标书材料」已删：标书材料不设借阅
  log(
    138,
    'biddingMaterial',
    2,
    '智能巡检类似项目业绩',
    'action',
    '超级管理员',
    '2026-07-11 09:20:00',
    { summary: '审核通过标书材料「智能巡检类似项目业绩」' }
  ),
  // ---------- 组织/权限 补齐 ----------
  // 须落在 mockUsers id=3 的现值 status:1「启用」
  log(139, 'user', 3, '李四', 'status', '超级管理员', '2026-07-01 09:00:00', {
    summary: '用户「李四」状态变更为「启用」'
  }),
  // 原指向 menu id=3（菜单树中不存在，抽屉按记录过滤永远查不到），改挂真实存在的「权限管理」
  log(142, 'menu', 9, '权限管理', 'update', '超级管理员', '2026-06-14 10:00:00', {
    changes: [{ field: 'orderNum', label: '显示排序', before: '10', after: '9' }]
  }),
  // ---------- 迁移自 id=5：须排在 id=106「转谈判中」(06-28) 之后 ----------
  // 商机 8 现值 stage=4（已转招投标），这条是该状态的来源动作
  log(
    143,
    'opportunity',
    8,
    '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    'action',
    '超级管理员',
    '2026-06-29 17:00:00',
    {
      summary: '转为招投标项目'
    }
  )
]
