// @ts-nocheck
/**
 * 审计操作日志种子数据（演示用）
 * - 覆盖全部 6 种操作类型：create/update/delete/status/assign/action
 * - 覆盖多个实体：商机、成本测算、跟进记录、爬虫平台、定时任务、数据字典、客户
 * - 直接构造 changes（不经 diffFields），避免依赖各实体字段标签的注册顺序
 * - entityId 对应各模块 mock 中真实存在的记录，保证抽屉能按记录过滤到数据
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
 * 构造一条种子日志（补齐 actionLabel，changes 缺省为空数组）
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
    changes: extra.changes || [],
    summary: extra.summary || '',
    createTime
  }
}

// 种子日志：按 id 正序声明，getAuditLogsMock 查询时统一按 id 倒序重排（最新在前）
export const SEED_AUDIT_LOGS = [
  // ---------- 商机 opportunity ----------
  log(1, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'create', '超级管理员', '2026-05-10 10:00:00', {
    summary: '新增商机「中石化华东智慧管网数字化项目」'
  }),
  log(2, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'update', '超级管理员', '2026-06-20 15:00:00', {
    changes: [
      { field: 'budget', label: '预算金额(万元)', before: '800', after: '850' },
      { field: 'stage', label: '商机状态', before: '跟进中', after: '谈判中' }
    ]
  }),
  log(3, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'status', '超级管理员', '2026-06-20 16:00:00', {
    summary: '状态由「跟进中」调整为「谈判中」'
  }),
  log(4, 'opportunity', 8, '南方电网广东输电线路监测项目', 'assign', '超级管理员', '2026-06-15 09:30:00', {
    summary: '分配负责人为「张伟」'
  }),
  log(5, 'opportunity', 8, '南方电网广东输电线路监测项目', 'action', '超级管理员', '2026-06-27 17:00:00', {
    summary: '转为招投标项目'
  }),
  // ---------- 成本测算 opportunityCost ----------
  log(6, 'opportunityCost', 1, '中石化华东智慧管网数字化项目', 'create', '超级管理员', '2026-06-10 14:00:00', {
    summary: '发起成本测算 V1：中石化华东智慧管网数字化项目-成本测算V1.xlsx'
  }),
  log(7, 'opportunityCost', 1, '中石化华东智慧管网数字化项目', 'update', '李娜', '2026-06-18 11:30:00', {
    summary: '重新测算 V2：成本测算-修订版.xlsx'
  }),
  log(8, 'opportunityCost', 8, '南方电网广东输电线路监测项目', 'create', '超级管理员', '2026-06-25 10:00:00', {
    summary: '发起成本测算 V1：含硬件采集设备.xlsx'
  }),
  // ---------- 跟进记录 opportunityFollow ----------
  log(9, 'opportunityFollow', 1, '中石化华东智慧管网数字化项目', 'action', '超级管理员', '2026-05-15 09:10:00', {
    summary: '电话跟进：首次电话沟通，了解客户初步预算和采购时间线'
  }),
  log(10, 'opportunityFollow', 1, '中石化华东智慧管网数字化项目', 'action', '超级管理员', '2026-06-20 15:20:00', {
    summary: '面谈跟进：与客户技术负责人深入沟通需求，确认平台核心…'
  }),
  log(11, 'opportunityFollow', 8, '南方电网广东输电线路监测项目', 'action', '王强', '2026-06-27 16:10:00', {
    summary: '面谈跟进：与南网技术部确认监测点位与硬件选型，客户认…'
  }),
  // ---------- 爬虫平台 crawlerPlatform ----------
  log(12, 'crawlerPlatform', 1, '中国招标投标公共服务平台', 'create', '超级管理员', '2026-05-10 10:00:00', {
    summary: '新增爬虫平台「中国招标投标公共服务平台」'
  }),
  log(13, 'crawlerPlatform', 1, '中国招标投标公共服务平台', 'update', '超级管理员', '2026-06-20 15:00:00', {
    changes: [
      { field: 'keywords', label: '采集关键词', before: '智慧城市,数字化平台', after: '智慧城市,数字化平台,大数据' },
      { field: 'crawlTimes', label: '采集时间', before: '01:00', after: '02:00、08:00、14:00' }
    ]
  }),
  log(14, 'crawlerPlatform', 3, '江苏省公共资源交易中心', 'status', '超级管理员', '2026-06-10 16:00:00', {
    summary: '平台状态变更为「停用」'
  }),
  log(15, 'crawlerPlatform', 7, '中国华能集团招标平台', 'delete', '超级管理员', '2026-06-15 16:30:00', {
    summary: '删除爬虫平台「中国华能集团招标平台」'
  }),
  // ---------- 定时任务 scheduledTask ----------
  log(16, 'scheduledTask', 4, '商机跟进逾期扫描', 'status', '超级管理员', '2026-07-15 18:00:00', {
    summary: '任务「商机跟进逾期扫描」状态变更为「已停止」'
  }),
  log(17, 'scheduledTask', 1, '爬虫商机抓取', 'action', '超级管理员', '2026-07-16 10:20:00', {
    summary: '手动立即执行任务「爬虫商机抓取」'
  }),
  log(18, 'scheduledTask', 5, '数据备份', 'status', '李娜', '2026-07-16 23:05:00', {
    summary: '任务「数据备份」状态变更为「运行中」'
  }),
  // ---------- 数据字典 dictDefinition ----------
  log(19, 'dictDefinition', 3, '项目类型', 'create', '超级管理员', '2026-05-12 09:00:00', {
    summary: '新增字典分类「项目类型」'
  }),
  log(20, 'dictDefinition', 3, '项目类型', 'update', '超级管理员', '2026-06-18 10:30:00', {
    changes: [{ field: 'dictName', label: '字典名称', before: '项目分类', after: '项目类型' }]
  }),
  log(21, 'dictDefinition', 10, '商机来源', 'status', '超级管理员', '2026-06-20 14:00:00', {
    summary: '字典分类「商机来源」状态变更为「启用」'
  }),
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
  log(24, 'biddingDocument', 1, '国网江苏电力智能巡检系统采购', 'action', '超级管理员', '2026-07-01 09:20:00', {
    summary: '上传招标公告「国网江苏智能巡检-招标公告.pdf」'
  }),
  log(25, 'biddingDocument', 1, '国网江苏电力智能巡检系统采购', 'action', '李娜', '2026-07-03 14:40:00', {
    summary: '上传招标文件「国网江苏智能巡检-招标文件.pdf」'
  }),
  // ---------- 投标结果 biddingResult（entityId=招投标项目 id） ----------
  log(26, 'biddingResult', 1, '国网江苏电力智能巡检系统采购', 'action', '超级管理员', '2026-07-27 10:00:00', {
    summary: '登记投标结果为「中标」'
  }),
  log(27, 'biddingCompetitor', 1, '国网江苏电力智能巡检系统采购', 'create', '王强', '2026-07-27 10:30:00', {
    summary: '新增竞争对手「江苏XX科技有限公司」'
  }),
  // ---------- 开标复盘 biddingReview（entityId=招投标项目 id） ----------
  log(28, 'biddingReview', 1, '国网江苏电力智能巡检系统采购', 'action', '招投标经理', '2026-07-26 15:10:00', {
    summary: '登记开标质疑'
  }),
  log(29, 'biddingReview', 1, '国网江苏电力智能巡检系统采购', 'create', '超级管理员', '2026-07-28 16:00:00', {
    summary: '新增投标复盘「国网江苏智能巡检项目复盘」'
  }),

  // ========== 2026-07-21 补齐：各列表操作日志缺口（竞对/合同/拜访/组织/权限/招投标/资信/字典等）==========
  // ---------- 竞对信息 biddingCompetitor（entityId=招投标项目 id）----------
  log(30, 'biddingCompetitor', 3, '苏州园区智慧安防项目', 'create', '王强', '2026-06-18 10:20:00', { summary: '新增竞争对手「某科技股份有限公司」' }),
  log(31, 'biddingCompetitor', 3, '苏州园区智慧安防项目', 'create', '王强', '2026-06-18 10:35:00', { summary: '新增竞争对手「智安视讯技术有限公司」' }),
  log(32, 'biddingCompetitor', 6, '中测新图智能测绘平台采购', 'create', '李娜', '2026-06-22 14:10:00', { summary: '新增竞争对手「中测新图智能测绘有限公司」' }),
  log(33, 'biddingCompetitor', 6, '中测新图智能测绘平台采购', 'delete', '李娜', '2026-06-25 09:30:00', { summary: '删除竞争对手「泰瑞数创科技有限公司」' }),
  // ---------- 合同 contract（列表页用 id、归档页用 contractId，同一套合同 id）----------
  log(34, 'contract', 1, '中石化华东智慧管网数字化服务框架合同', 'create', '超级管理员', '2026-06-15 09:00:00', { summary: '新增合同「中石化华东智慧管网数字化服务框架合同」' }),
  log(35, 'contract', 1, '中石化华东智慧管网数字化服务框架合同', 'update', '张伟', '2026-06-28 11:00:00', {
    changes: [
      { field: 'amount', label: '合同金额(万元)', before: '820', after: '850' },
      { field: 'status', label: '合同状态', before: '审批中', after: '已生效' }
    ]
  }),
  log(36, 'contract', 2, '国网江苏电力营销系统升级订单合同', 'create', '李娜', '2026-06-20 15:30:00', { summary: '新增合同「国网江苏电力营销系统升级订单合同」' }),
  log(37, 'contract', 3, '南方电网广东配网自动化建设框架合同', 'status', '超级管理员', '2026-07-01 10:00:00', { summary: '合同状态变更为「已生效」' }),
  log(38, 'contract', 7, '中石化华东智慧管网运维范围补充协议', 'action', '张伟', '2026-07-05 16:20:00', { summary: '合同归档：中石化华东智慧管网运维范围补充协议' }),
  log(39, 'contract', 13, '国网浙江电力调度系统改造订单合同', 'action', '李娜', '2026-07-08 14:40:00', { summary: '合同归档：国网浙江电力调度系统改造订单合同' }),
  // ---------- 拜访 visit ----------
  log(40, 'visit', 1, '中石化华东分公司', 'create', '超级管理员', '2026-06-12 09:15:00', { summary: '新增拜访记录：中石化华东分公司' }),
  log(41, 'visit', 2, '国家电网浙江电力公司', 'create', '王强', '2026-06-18 10:30:00', { summary: '新增拜访记录：国家电网浙江电力公司' }),
  log(42, 'visit', 3, '陕西延长石油集团', 'update', '张伟', '2026-06-25 15:00:00', {
    changes: [{ field: 'result', label: '拜访结果', before: '待跟进', after: '已达成合作意向' }]
  }),
  // ---------- 组织-部门 department ----------
  log(43, 'department', 1, '总公司', 'create', '超级管理员', '2026-05-06 09:00:00', { summary: '新增部门「总公司」' }),
  log(44, 'department', 2, '北京分公司', 'update', '超级管理员', '2026-06-10 14:20:00', {
    changes: [{ field: 'leaderName', label: '负责人', before: '空', after: '张伟' }]
  }),
  log(45, 'department', 21, '技术部', 'create', '超级管理员', '2026-05-08 10:30:00', { summary: '新增部门「技术部」' }),
  // ---------- 组织-岗位 position ----------
  log(46, 'position', 1, '总经理', 'create', '超级管理员', '2026-05-06 09:10:00', { summary: '新增岗位「总经理」' }),
  log(47, 'position', 2, '分公司经理', 'create', '超级管理员', '2026-05-06 09:12:00', { summary: '新增岗位「分公司经理」' }),
  log(48, 'position', 3, '部门经理', 'update', '超级管理员', '2026-06-15 11:00:00', {
    changes: [{ field: 'remark', label: '备注', before: '空', after: '负责部门日常管理' }]
  }),
  // ---------- 组织-用户 user（用户表 id 跳过 2）----------
  log(49, 'user', 1, '超级管理员', 'update', '超级管理员', '2026-06-01 08:30:00', {
    changes: [{ field: 'phone', label: '手机号', before: '13800138000', after: '13900139000' }]
  }),
  log(50, 'user', 3, '李四', 'create', '超级管理员', '2026-05-20 10:00:00', { summary: '新增用户「李四(liuzhy002)」' }),
  log(51, 'user', 4, '王强', 'status', '超级管理员', '2026-06-18 16:00:00', { summary: '用户「王强」状态变更为「启用」' }),
  // ---------- 权限-角色 role ----------
  log(52, 'role', 1, '系统管理员', 'update', '超级管理员', '2026-06-05 09:40:00', { summary: '更新角色「系统管理员」的菜单权限' }),
  log(53, 'role', 2, '省公司管理员', 'create', '超级管理员', '2026-05-12 14:00:00', { summary: '新增角色「省公司管理员」' }),
  log(54, 'role', 3, '分公司管理员', 'assign', '超级管理员', '2026-06-20 15:30:00', { summary: '为角色「分公司管理员」分配数据权限' }),
  // ---------- 权限-菜单 menu ----------
  log(55, 'menu', 1, '工作台', 'create', '超级管理员', '2026-05-06 08:00:00', { summary: '新增菜单「工作台」' }),
  log(56, 'menu', 2, '客户管理', 'update', '超级管理员', '2026-06-12 10:20:00', {
    changes: [{ field: 'orderNum', label: '显示排序', before: '2', after: '1' }]
  }),
  log(57, 'menu', 8, '系统管理', 'status', '超级管理员', '2026-06-22 11:15:00', { summary: '菜单「系统管理」状态变更为「显示」' }),
  // ---------- 招投标基本信息 bidding（列表页与详情基本信息 Tab 共用，entityId=项目 id）----------
  log(58, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'create', '超级管理员', '2026-06-28 09:00:00', { summary: '新增招投标项目「国网江苏电力智能巡检系统采购」' }),
  log(59, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'update', '李娜', '2026-07-02 10:30:00', {
    changes: [
      { field: 'budget', label: '项目预算(万元)', before: '1200', after: '1350' },
      { field: 'bidDeadline', label: '投标截止时间', before: '2026-07-20', after: '2026-07-25' }
    ]
  }),
  log(60, 'bidding', 2, '中石化华东智慧管网数字化项目', 'create', '超级管理员', '2026-06-15 14:00:00', { summary: '新增招投标项目「中石化华东智慧管网数字化项目」' }),
  log(61, 'bidding', 3, '苏州园区智慧安防项目', 'status', '王强', '2026-06-30 16:20:00', { summary: '项目阶段推进为「已开标」' }),
  // ---------- 投标费用 biddingFee ----------
  log(62, 'biddingFee', 1, '国网江苏电力智能巡检系统采购-投标保证金', 'create', '李娜', '2026-07-01 09:20:00', { summary: '申请投标保证金费用' }),
  log(63, 'biddingFee', 1, '国网江苏电力智能巡检系统采购-投标保证金', 'status', '超级管理员', '2026-07-02 10:00:00', { summary: '费用状态变更为「已支付」' }),
  log(64, 'biddingFee', 2, '国网江苏电力智能巡检系统采购-投标报名费', 'create', '李娜', '2026-07-01 09:25:00', { summary: '申请投标报名费费用' }),
  log(65, 'biddingFee', 3, '苏州园区智慧安防项目-投标代理费', 'status', '张伟', '2026-07-03 15:00:00', { summary: '费用状态变更为「已回款」' }),
  // ---------- 招标材料 biddingMaterial（entityId=材料记录 id）----------
  log(66, 'biddingMaterial', 1, '企业营业执照及资质证书', 'create', '超级管理员', '2026-06-20 09:00:00', { summary: '上传标书材料「企业营业执照及资质证书」' }),
  log(67, 'biddingMaterial', 2, '智能巡检类似项目业绩', 'create', '李娜', '2026-06-22 14:30:00', { summary: '上传标书材料「智能巡检类似项目业绩」' }),
  log(68, 'biddingMaterial', 3, '项目负责人及技术人员证书', 'delete', '王强', '2026-07-01 11:00:00', { summary: '删除标书材料「项目负责人及技术人员证书」' }),
  // ---------- 企业资信-基础信息 creditBasic（各子表 id 独立）----------
  log(69, 'creditBasic', 1, '华能建设工程集团有限公司', 'create', '超级管理员', '2026-05-15 09:00:00', { summary: '新增企业基础信息「华能建设工程集团有限公司」' }),
  log(70, 'creditBasic', 2, '华能能源科技有限公司', 'update', '李娜', '2026-06-10 11:30:00', {
    changes: [{ field: 'registerCapital', label: '注册资本', before: '5000万元', after: '8000万元' }]
  }),
  log(71, 'creditBasic', 3, '国网电力工程建设有限公司', 'create', '超级管理员', '2026-05-16 10:00:00', { summary: '新增企业基础信息「国网电力工程建设有限公司」' }),
  // ---------- 企业资信-财务信息（并入基础信息，记为 creditBasic 更新）----------
  log(72, 'creditBasic', 1, '华能建设工程集团有限公司', 'update', '李娜', '2026-05-18 14:00:00', { summary: '更新财务信息「华能建设工程集团有限公司」' }),
  log(73, 'creditBasic', 1, '华能建设工程集团有限公司', 'update', '李娜', '2026-06-12 15:20:00', {
    changes: [{ field: 'finances', label: '财务信息', before: '12亿元', after: '13.5亿元' }]
  }),
  // ---------- 企业资信-资质证照 creditLicense ----------
  log(76, 'creditLicense', 1, '建筑工程施工总承包一级', 'create', '超级管理员', '2026-05-22 11:00:00', { summary: '新增资质证照「建筑工程施工总承包一级」' }),
  log(77, 'creditLicense', 2, '营业执照', 'update', '李娜', '2026-06-15 14:30:00', {
    changes: [{ field: 'validEnd', label: '有效期止', before: '2026-12-31', after: '2027-12-31' }]
  }),
  // ---------- 商机 opportunity 部分补齐（原仅覆盖 id 1、8）----------
  log(82, 'opportunity', 2, '国网江苏电力营销系统升级', 'create', '王强', '2026-05-22 09:30:00', { summary: '新增商机「国网江苏电力营销系统升级」' }),
  log(83, 'opportunity', 3, '苏州工业园区智慧园区平台招标', 'update', '李娜', '2026-06-14 15:00:00', {
    changes: [{ field: 'stage', label: '商机状态', before: '初步接触', after: '方案沟通' }]
  }),
  log(84, 'opportunity', 4, '华能山东火电厂智能运维平台', 'assign', '超级管理员', '2026-06-16 10:00:00', { summary: '分配负责人为「王强」' }),
  log(85, 'opportunity', 5, '大唐甘肃风光储一体化管控系统', 'create', '张伟', '2026-06-01 14:20:00', { summary: '新增商机「大唐甘肃风光储一体化管控系统」' }),
  // ---------- 客户 customer 部分补齐（原仅覆盖 id 2）----------
  log(86, 'customer', 1, '中石化集团有限公司', 'create', '超级管理员', '2026-05-08 09:00:00', { summary: '新增客户「中石化集团有限公司」' }),
  log(87, 'customer', 3, '国家电网江苏电力公司', 'update', '李娜', '2026-06-11 11:20:00', {
    changes: [{ field: 'customerGrade', label: '客户等级', before: 'B', after: 'A' }]
  }),
  log(88, 'customer', 4, '苏州工业园区科技有限公司', 'assign', '超级管理员', '2026-06-13 15:40:00', { summary: '分配负责人为「王强」' }),
  // ---------- 爬虫平台 crawlerPlatform 补齐（原覆盖 1、3、7）----------
  log(89, 'crawlerPlatform', 2, '中国政府采购网', 'create', '超级管理员', '2026-05-11 10:00:00', { summary: '新增爬虫平台「中国政府采购网」' }),
  // ---------- 定时任务 scheduledTask 补齐（原覆盖 1、4、5）----------
  log(90, 'scheduledTask', 2, '合同到期提醒', 'action', '超级管理员', '2026-07-16 08:30:00', { summary: '手动立即执行任务「合同到期提醒」' }),
  log(91, 'scheduledTask', 3, '拜访计划通知', 'status', '李娜', '2026-07-16 09:00:00', { summary: '任务「拜访计划通知」状态变更为「运行中」' }),
  // ---------- 数据字典 dictDefinition 补齐（原覆盖 3、10）----------
  log(92, 'dictDefinition', 1, '客户大类', 'create', '超级管理员', '2026-05-12 08:50:00', { summary: '新增字典分类「客户大类」' }),
  log(93, 'dictDefinition', 2, '客户小类', 'update', '超级管理员', '2026-06-18 10:00:00', {
    changes: [{ field: 'status', label: '状态', before: '停用', after: '启用' }]
  }),

  // ========== 2026-08-20 补齐：丰富演示数据量（加密核心记录的操作时间线 + 覆盖更多操作人/动作）==========
  // ---------- 商机 opportunity 1 时间线加密 ----------
  log(100, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'update', '李娜', '2026-06-25 10:15:00', {
    changes: [
      { field: 'contactPerson', label: '联系人', before: '王工', after: '王建国' },
      { field: 'contactPhone', label: '联系电话', before: '13800001111', after: '13800002222' }
    ]
  }),
  log(101, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'update', '超级管理员', '2026-07-02 14:30:00', {
    changes: [
      { field: 'budget', label: '预算金额(万元)', before: '850', after: '920' },
      { field: 'expectedSignDate', label: '预计签约时间', before: '2026-08-30', after: '2026-09-15' }
    ]
  }),
  log(102, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'status', '超级管理员', '2026-07-10 16:40:00', {
    summary: '状态由「谈判中」调整为「赢单」'
  }),
  log(103, 'opportunity', 1, '中石化华东智慧管网数字化项目', 'action', '超级管理员', '2026-07-11 09:00:00', {
    summary: '关联已生效合同「中石化华东智慧管网数字化服务框架合同」'
  }),
  // ---------- 商机 opportunity 8 时间线加密 ----------
  log(104, 'opportunity', 8, '南方电网广东输电线路监测项目', 'update', '张伟', '2026-06-20 11:20:00', {
    changes: [{ field: 'stage', label: '商机状态', before: '跟进中', after: '方案沟通' }]
  }),
  log(105, 'opportunity', 8, '南方电网广东输电线路监测项目', 'update', '张伟', '2026-06-25 15:00:00', {
    changes: [
      { field: 'budget', label: '预算金额(万元)', before: '600', after: '680' },
      { field: 'competitorInfo', label: '竞争对手', before: '空', after: '广东XX智能科技' }
    ]
  }),
  log(106, 'opportunity', 8, '南方电网广东输电线路监测项目', 'status', '超级管理员', '2026-06-28 10:00:00', {
    summary: '状态由「方案沟通」调整为「谈判中」'
  }),
  // ---------- 客户 customer 2 时间线加密 ----------
  log(107, 'customer', 2, '中石化华东分公司', 'update', '李娜', '2026-06-25 09:30:00', {
    changes: [
      { field: 'contactAddress', label: '联系地址', before: '南京市鼓楼区', after: '南京市建邺区江东中路' },
      { field: 'customerGrade', label: '客户等级', before: 'B', after: 'A' }
    ]
  }),
  log(108, 'customer', 2, '中石化华东分公司', 'action', '张伟', '2026-06-26 14:00:00', {
    summary: '新增关键人「刘总（采购部部长）」'
  }),
  log(109, 'customer', 2, '中石化华东分公司', 'update', '李娜', '2026-07-05 11:15:00', {
    changes: [{ field: 'remark', label: '备注', before: '空', after: '重点战略客户，季度需回访一次' }]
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
  log(113, 'contract', 1, '中石化华东智慧管网数字化服务框架合同', 'action', '张伟', '2026-07-02 10:20:00', {
    summary: '提交合同审批'
  }),
  log(114, 'contract', 1, '中石化华东智慧管网数字化服务框架合同', 'action', '超级管理员', '2026-07-04 16:00:00', {
    summary: '合同审批通过'
  }),
  log(115, 'contract', 2, '国网江苏电力营销系统升级订单合同', 'update', '李娜', '2026-07-06 11:30:00', {
    changes: [{ field: 'amount', label: '合同金额(万元)', before: '480', after: '520' }]
  }),
  log(116, 'contract', 3, '南方电网广东配网自动化建设框架合同', 'action', '张伟', '2026-07-10 14:20:00', {
    summary: '合同归档：南方电网广东配网自动化建设框架合同'
  }),
  // ---------- 招投标 bidding 1 时间线加密 ----------
  log(117, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'update', '李娜', '2026-07-05 09:30:00', {
    changes: [{ field: 'agentCompany', label: '招标代理机构', before: '空', after: '江苏招标咨询有限公司' }]
  }),
  log(118, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'assign', '超级管理员', '2026-07-06 10:00:00', {
    summary: '分配二次负责人为「王强」'
  }),
  log(119, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'status', '李娜', '2026-07-20 15:00:00', {
    summary: '项目阶段推进为「投标中」'
  }),
  log(120, 'bidding', 1, '国网江苏电力智能巡检系统采购', 'status', '超级管理员', '2026-07-26 09:30:00', {
    summary: '项目阶段推进为「已开标」'
  }),
  // ---------- 招投标 bidding 2/3 补齐 ----------
  log(121, 'bidding', 2, '中石化华东智慧管网数字化项目', 'update', '张伟', '2026-06-20 10:40:00', {
    changes: [{ field: 'budget', label: '项目预算(万元)', before: '900', after: '950' }]
  }),
  log(122, 'bidding', 3, '苏州园区智慧安防项目', 'action', '王强', '2026-07-02 11:00:00', {
    summary: '登记投标结果为「未中标」'
  }),
  // ---------- 跟进记录 opportunityFollow 补齐 ----------
  log(123, 'opportunityFollow', 1, '中石化华东智慧管网数字化项目', 'action', '李娜', '2026-07-01 10:30:00', {
    summary: '邮件跟进：发送产品方案与报价单，等待客户内部评审反馈'
  }),
  log(124, 'opportunityFollow', 2, '国网江苏电力营销系统升级', 'action', '王强', '2026-06-05 14:00:00', {
    summary: '电话跟进：确认招标时间窗口与资质门槛要求'
  }),
  log(125, 'opportunityFollow', 3, '苏州工业园区智慧园区平台招标', 'action', '李娜', '2026-06-15 16:20:00', {
    summary: '面谈跟进：现场勘查项目场地，明确点位分布与网络条件'
  }),
  // ---------- 拜访 visit 补齐 ----------
  log(126, 'visit', 1, '中石化华东分公司', 'update', '超级管理员', '2026-06-20 09:00:00', {
    changes: [{ field: 'result', label: '拜访结果', before: '待跟进', after: '已明确采购意向' }]
  }),
  log(127, 'visit', 4, '南方电网广东公司', 'create', '张伟', '2026-06-28 10:15:00', { summary: '新增拜访记录：南方电网广东公司' }),
  log(128, 'visit', 5, '大唐甘肃发电公司', 'create', '李娜', '2026-07-02 14:30:00', { summary: '新增拜访记录：大唐甘肃发电公司' }),
  // ---------- 投标费用 biddingFee 补齐 ----------
  log(129, 'biddingFee', 2, '国网江苏电力智能巡检系统采购-投标报名费', 'status', '超级管理员', '2026-07-03 10:00:00', { summary: '费用状态变更为「已支付」' }),
  log(130, 'biddingFee', 4, '中石化华东智慧管网数字化项目-投标保证金', 'create', '李娜', '2026-06-18 09:00:00', { summary: '申请投标保证金费用' }),
  log(131, 'biddingFee', 1, '国网江苏电力智能巡检系统采购-投标保证金', 'action', '张伟', '2026-08-01 10:00:00', { summary: '申请保证金退还' }),
  // ---------- 企业资信 creditBasic 补齐 ----------
  log(132, 'creditBasic', 2, '华能能源科技有限公司', 'update', '李娜', '2026-06-20 11:00:00', {
    changes: [{ field: 'legalPerson', label: '法定代表人', before: '空', after: '陈明' }]
  }),
  log(133, 'creditBasic', 4, '大唐新能源投资有限公司', 'create', '超级管理员', '2026-06-01 09:30:00', { summary: '新增企业基础信息「大唐新能源投资有限公司」' }),
  // ---------- 资质证照 creditLicense 补齐 ----------
  log(134, 'creditLicense', 3, '安全生产许可证', 'create', '李娜', '2026-06-20 10:00:00', { summary: '新增资质证照「安全生产许可证」' }),
  log(135, 'creditLicense', 1, '建筑工程施工总承包一级', 'action', '超级管理员', '2026-08-05 09:00:00', { summary: '资质证照即将到期提醒已触发' }),
  // ---------- 标书材料 biddingMaterial 补齐 ----------
  log(136, 'biddingMaterial', 4, '财务审计报告近三年', 'create', '李娜', '2026-06-25 10:30:00', { summary: '上传标书材料「财务审计报告近三年」' }),
  log(137, 'biddingMaterial', 1, '企业营业执照及资质证书', 'action', '王强', '2026-07-10 14:00:00', { summary: '借阅标书材料「企业营业执照及资质证书」' }),
  log(138, 'biddingMaterial', 2, '智能巡检类似项目业绩', 'action', '超级管理员', '2026-07-11 09:20:00', { summary: '审核通过标书材料「智能巡检类似项目业绩」' }),
  // ---------- 组织/权限 补齐 ----------
  log(139, 'user', 3, '李四', 'status', '超级管理员', '2026-07-01 09:00:00', { summary: '用户「李四」状态变更为「停用」' }),
  log(140, 'department', 22, '市场部', 'create', '超级管理员', '2026-05-08 10:40:00', { summary: '新增部门「市场部」' }),
  log(141, 'role', 4, '普通业务员', 'create', '超级管理员', '2026-05-13 09:00:00', { summary: '新增角色「普通业务员」' }),
  log(142, 'menu', 3, '商机管理', 'update', '超级管理员', '2026-06-14 10:00:00', {
    changes: [{ field: 'orderNum', label: '显示排序', before: '3', after: '2' }]
  })
]
