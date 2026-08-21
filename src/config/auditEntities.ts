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
}

export const AUDIT_ENTITIES: Record<string, AuditEntityMeta> = {
  // ——— 客户 ———
  customer: { label: '客户', exposed: true, entryCount: 3 },
  customerKeyPerson: { label: '客户关键人', exposed: true },

  // ——— 线索 ———
  clue: { label: '线索', exposed: true, entryCount: 5 },
  clueFollow: { label: '线索跟进记录', exposed: true },

  // ——— 商机 ———
  opportunity: { label: '商机', exposed: true, entryCount: 10 },
  opportunityFollow: { label: '商机跟进记录', exposed: true },
  opportunityCost: { label: '商机成本测算', exposed: true },

  // ——— 合同 ———
  contract: { label: '合同', exposed: true, entryCount: 4 },
  contractSubject: { label: '合同主体', exposed: true },
  blankDraftApproval: { label: '无合同起拟审批', exposed: true, entryCount: 2 },
  sealApply: { label: '用印申请', exposed: true },

  // ——— 招投标 ———
  bidding: { label: '招投标项目', exposed: true, entryCount: 3 },
  biddingDocument: { label: '招标文件', exposed: true },
  biddingResult: { label: '投标结果', exposed: true },
  biddingReview: { label: '开标复盘', exposed: true },
  biddingCompetitor: { label: '竞争对手', exposed: true },
  biddingFee: { label: '投标费用', exposed: true },
  bidDocMaking: { label: '标书制作', exposed: true },
  bidDocReview: { label: '标书审核', exposed: true },

  // ——— 标书材料库 ———
  biddingMaterial: { label: '标书材料', exposed: true },
  biddingMaterialCategory: { label: '材料分类', exposed: true },

  // ——— 企业资信 ———
  creditBasic: { label: '企业资信基本信息', exposed: true },
  creditLicense: { label: '资质证书', exposed: true },

  // ——— 拜访 ———
  visit: { label: '拜访记录', exposed: true, entryCount: 3 },

  // ——— 组织与权限 ———
  department: { label: '部门', exposed: true },
  position: { label: '职位', exposed: true },
  user: { label: '用户', exposed: true },
  role: { label: '角色', exposed: true },
  menu: { label: '菜单', exposed: true },

  // ——— 系统配置 ———
  dictDefinition: { label: '字典分类', exposed: true },
  dictItem: { label: '字典项', exposed: true },
  dictFieldPlacement: { label: '字段位置配置', exposed: true },
  dictLinkageRule: { label: '字典联动规则', exposed: true },
  dictMapping: { label: '字典映射', exposed: true },
  crawlerPlatform: { label: '爬虫平台', exposed: true },

  // ——— 无界面宿主，显式豁免 ———
  entityConversion: {
    label: '字段转换配置',
    exposed: false,
    exemptReason: '仅 mock 转换引擎内部调用，无页面/API/路由宿主，无处挂载入口'
  }
}

/**
 * 取实体中文名；未登记时回退 entityType 本身，避免界面出现空标题
 * @param entityType 实体类型
 */
export function getAuditEntityLabel(entityType: string): string {
  return AUDIT_ENTITIES[entityType]?.label || entityType
}
