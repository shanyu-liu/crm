/**
 * 操作日志实体注册表 —— 全系统唯一事实来源
 *
 * 每个有审计埋点的 entityType 必须在此登记。构建期守卫脚本
 * （scripts/check-audit-entries.ts）会做三向校验：
 *   1. 埋点 ⊆ 注册表    —— 新增模块漏登记 → 构建失败
 *   2. 注册表 ⊆ 埋点    —— 僵尸配置 → 构建失败
 *   3. exposed 有入口   —— 日志在写但界面查不到 → 构建失败
 *   4. 入口处数吻合    —— 多宿主实体被单侧删除 → 构建失败
 *   5. 入口实体已登记  —— 界面挂出点开无内容的死按钮 → 构建失败
 *   6. 豁免实体无入口  —— exposed 标记与实际不符 → 构建失败
 *
 * 新增业务模块时：先在此登记，再写埋点与入口。
 * 同一区块要合并多条日志流到一个入口时，见文件末尾的 AUDIT_ENTITY_GROUPS。
 */

/** 单个实体的审计元信息 */
export interface AuditEntityMeta {
  /** 实体中文名，用于抽屉标题与守卫报错信息 */
  label: string
  /** 是否在界面暴露「操作日志」入口 */
  exposed: boolean
  /** 豁免原因；exposed 为 false 时必填，供守卫脚本核对 */
  exemptReason?: string
  /**
   * 预期界面入口处数，默认 1。
   * 守卫脚本比对实际引用处数，不一致即构建失败——防止多宿主实体（如客户同时挂
   * 列表行与详情抽屉）被单侧删除后，因另一侧仍有引用而漏检。
   * 有意增删入口时同步改这个数字，改动即成为一行可 review 的 diff。
   */
  entryCount?: number
  /**
   * 已迁走的模块：只保留历史日志，不再产生新日志，
   * 系统操作日志页的模块下拉不列出（3.5.8.6-2）
   */
  retired?: boolean
}

export const AUDIT_ENTITIES: Record<string, AuditEntityMeta> = {
  // ——— 客户 ———
  // 含关键人详情、经营单元详情的审批记录：两者的审批单都挂在客户名下，按 entity-type="customer" 取
  customer: { label: '客户', exposed: true, entryCount: 5 },
  customerKeyPerson: { label: '客户关键人', exposed: true },
  // 两处入口：单元树行内按钮、详情抽屉日志按钮（详情审批记录改按所属客户取，计入 customer）
  customerBusinessUnit: { label: '甲方经营单元', exposed: true, entryCount: 2 },

  // ——— 线索 ———
  // 6 处含线索详情「审批流程」页签的 ApprovalFlow（守卫按 entity-type 属性计数，与商机同口径）
  clue: { label: '线索', exposed: true, entryCount: 6 },
  clueFollow: { label: '线索跟进记录', exposed: true },

  // ——— 商机 ———
  // 公海详情抽屉改为复用 OpportunityDetail 只读模式，其原有的日志按钮与审批流 2 处入口并入 OpportunityDetail
  opportunity: { label: '商机', exposed: true, entryCount: 7 },
  opportunityFollow: { label: '商机跟进记录', exposed: true },
  opportunityCost: {
    label: '商机历史成本测算',
    exposed: false,
    exemptReason: '保留历史日志；成本测算已迁至招投标项目，商机不再提供入口',
    retired: true
  },

  // ——— 合同 ———
  contract: { label: '合同', exposed: true, entryCount: 3 },
  // 三处入口：归档列表行操作列 + 归档记录详情抽屉 + 合同详情「档案归档」Tab 行操作列
  contractArchive: { label: '合同归档记录', exposed: true, entryCount: 3 },
  contractSubject: { label: '合同主体', exposed: true },
  biddingUnitSubject: { label: '投标单位主体', exposed: true },
  regionMarketManager: { label: '区域与市场人员映射关系', exposed: true },
  biddingAssignReceiver: { label: '招投标立项分配接收人', exposed: true },
  clueViewScope: { label: '线索分配查看范围', exposed: true },
  opportunityViewScope: { label: '商机分配查看范围', exposed: true },
  blankDraftApproval: { label: '无合同报备审批', exposed: true, entryCount: 2 },

  // ——— 招投标 ———
  // 四处入口：列表行操作列 + 详情抽屉两处 + 立项审批独立页面的行操作列
  bidding: { label: '招投标项目', exposed: true, entryCount: 4 },
  biddingDocument: { label: '招标文件', exposed: true },
  biddingCost: { label: '招投标成本测算', exposed: true },
  biddingResult: { label: '投标结果', exposed: true },
  biddingReview: { label: '开标复盘', exposed: true },
  biddingCompetitor: { label: '竞争对手', exposed: true },
  // 四处命中：投标费用管理页行操作列 + 项目详情「投标费用」页签行操作列 + 费用详情抽屉
  // （抽屉头部日志按钮 + 审批流程组件的 entity-type 同被入口扫描计入，故抽屉占 2）
  biddingFee: { label: '投标费用', exposed: true, entryCount: 4 },
  bidDocMaking: { label: '标书制作', exposed: true },
  // 两处入口：项目详情的标书区块（bidDoc 组入口）+ 标书审核独立页面的行操作列
  bidDocReview: { label: '标书审核', exposed: true, entryCount: 2 },

  // ——— 标书材料库 ———
  biddingMaterial: { label: '标书材料', exposed: true },
  biddingMaterialCategory: { label: '材料分类', exposed: true },

  // ——— 企业资信 ———
  creditBasic: { label: '企业资信基本信息', exposed: true },
  creditLicense: { label: '资质与证照', exposed: true },

  // ——— 拜访 ———
  // 3 处：拜访列表、拜访详情、客户详情拜访 Tab
  visit: { label: '拜访记录', exposed: true, entryCount: 3 },

  // ——— 组织与权限 ———
  department: { label: '部门', exposed: true },
  position: { label: '职位', exposed: true },
  user: { label: '用户', exposed: true },
  role: { label: '角色', exposed: true },
  menu: { label: '菜单', exposed: true },

  // ——— 系统配置 ———
  dictDefinition: { label: '字段定义', exposed: true },
  dictItem: { label: '字典项', exposed: true },
  dictFieldPlacement: { label: '字段位置配置', exposed: true },
  dictLinkageRule: { label: '字典联动规则', exposed: true },
  dictMapping: { label: '字典映射', exposed: true },
  crawlerPlatform: { label: '爬虫平台', exposed: true },

  // ——— 规则配置（单例，entityId 固定 1，入口挂在配置页区块标题栏） ———
  clueAssignRule: { label: '线索分配规则', exposed: true },
  expiryClueRule: { label: '合同到期线索规则', exposed: true },
  biddingLossClueRule: { label: '招投标未中标线索规则', exposed: true },
  renewalWindowRule: { label: '续标认定规则', exposed: true },
  licenseExpiryRule: { label: '证照到期提醒规则', exposed: true },
  biddingOpenRemindRule: { label: '开标提醒规则', exposed: true },
  staleLeadReleaseRule: { label: '超时释放规则', exposed: true },

  // ——— 工作台 ———
  reminder: {
    label: '待办提醒',
    exposed: false,
    exemptReason: '工作台待办列表不提供操作日志入口，保留埋点与历史日志'
  },

  // ——— 系统级动作：不属于任何单条业务记录，统一在「系统操作日志」页查看 ———
  loginSession: {
    label: '登录登出',
    exposed: false,
    exemptReason: '无单条业务记录宿主，在系统管理「系统操作日志」页按模块筛选查看'
  },
  dataExport: {
    label: '数据导出',
    exposed: false,
    exemptReason: '无单条业务记录宿主，在系统管理「系统操作日志」页按模块筛选查看'
  },
  dataImport: {
    label: '批量导入',
    exposed: false,
    exemptReason: '无单条业务记录宿主，在系统管理「系统操作日志」页按模块筛选查看'
  },

  // ——— 无界面宿主，显式豁免 ———
  entityConversion: {
    label: '字段转换配置',
    exposed: false,
    exemptReason:
      '启停入口嵌在合同到期线索规则、招投标未中标线索规则页内，不是独立记录页，日志在系统管理「系统操作日志」页按模块筛选查看'
  }
}

/**
 * 取实体中文名；未登记时回退 entityType 本身，避免界面出现空标题
 * @param entityType 实体类型
 */
export function getAuditEntityLabel(entityType: string): string {
  return AUDIT_ENTITIES[entityType]?.label || entityType
}

/** 实体组：同一区块下多条日志流合并到一个入口时使用 */
export interface AuditEntityGroupMeta {
  /** 组中文名，用于抽屉标题 */
  label: string
  /** 组成员 entityType，须均已在 AUDIT_ENTITIES 登记 */
  members: string[]
}

/**
 * 操作日志实体组注册表
 *
 * 一个业务区块下有多条独立日志流、且它们的 entityId 同源时，登记成组即可只挂一个
 * 「操作日志」入口，抽屉内按时间合流展示、每条标注来源。
 *
 * 只用于「同源」场景：组内各成员的 entityId 必须是同一个值（否则一次点击取不到全部）。
 * 守卫脚本（scripts/check-audit-entries.ts）会把组入口展开计入各成员的入口处数，
 * 并校验成员均已登记 —— 因此改组成员等同于改入口，会被入口数校验拦下。
 */
export const AUDIT_ENTITY_GROUPS: Record<string, AuditEntityGroupMeta> = {
  // 标书制作与标书审核的 entityId 均为所属招投标项目 id，见 src/mock/bidDocument.ts 埋点
  bidDoc: { label: '标书', members: ['bidDocMaking', 'bidDocReview'] }
}

/**
 * 取实体组成员；未登记的组返回空数组
 * @param groupKey 组键
 */
export function getAuditGroupMembers(groupKey: string): string[] {
  return AUDIT_ENTITY_GROUPS[groupKey]?.members || []
}

/**
 * 取实体组中文名；未登记时回退组键本身
 * @param groupKey 组键
 */
export function getAuditGroupLabel(groupKey: string): string {
  return AUDIT_ENTITY_GROUPS[groupKey]?.label || groupKey
}
