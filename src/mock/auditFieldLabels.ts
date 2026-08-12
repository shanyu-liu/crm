// @ts-nocheck
/**
 * 审计字段中文名映射与枚举值格式化
 * - 为每个实体维护「字段 key → 中文名」，仅映射业务字段（内部辅助字段不映射即被差异计算忽略）
 * - 枚举字段提供格式化器，把码值转成可读文本（如 customerStatus: 3 → 成交）
 */

// ==================== 枚举值字典 ====================
const ENUM_MAPS: Record<string, Record<string | number, string>> = {
  customerStatus: { 1: '潜在客户', 2: '合作客户' },
  customerSource: {
    1: '领导推荐',
    2: '主动陌拜',
    3: '老客户推荐',
    4: '合作渠道推荐',
    5: '客户主动来访',
    6: '线上获取（网站、公众号、来电等）',
    7: '市场活动获取（展览、展会、论坛等）',
    8: '其他'
  },
  opportunityStage: {
    1: '待跟进',
    2: '跟进中',
    3: '谈判中',
    4: '已终止',
    5: '转招投标',
    6: '无效'
  },
  opportunitySource: { 1: '客户转介绍', 2: '招投标平台', 3: '线下展会', 4: '其他' },
  leadLevel: { A: 'A 级（高价值）', B: 'B 级（中价值）', C: 'C 级（低价值）' },
  businessTypes: { 1: '支撑型项目', 2: '紧密型项目' },
  commonStatus: { 0: '禁用', 1: '启用' },
  priority: { high: '高', medium: '中', normal: '普通', low: '低' }
}

// ==================== 各实体字段中文名 ====================
// key 为实体 type，value 为该实体「字段 key → 中文名」
const FIELD_LABELS: Record<string, Record<string, string>> = {
  customer: {
    customerStatus: '客户状态',
    name: '客户名称',
    shortName: '客户简称',
    customerCode: '客户编码',
    taxNumber: '客户税号',
    category: '所属类别',
    customerType: '客户类型',
    province: '所在地-省',
    city: '所在地-市',
    address: '详细地址',
    businessSegmentId: '所属业务板块',
    businessSegmentName: '所属业务板块',
    industryLine: '行业线',
    parentId: '上级客户',
    level: '客户层级',
    departmentId: '所属部门',
    departmentName: '所属部门',
    ownerId: '客户经理',
    ownerName: '客户经理',
    customerGrade: '客户等级',
    source: '客户来源',
    hrServiceDemand: '人力资源服务业务需求',
    budgetInfo: '资金预算情况',
    competitionInfo: '竞争情况',
    cooperationInfo: '合作情况',
    remark: '备注'
  },
  opportunity: {
    name: '商机名称',
    customerName: '客户单位',
    contactName: '联系人姓名',
    contactPhone: '联系人电话',
    contactAddress: '联系地址',
    businessRegion: '业务区域',
    industryLine: '所属行业线',
    relatedTenderUrl: '关联招标公示',
    budget: '商机金额(万元)',
    businessTypes: '项目类型',
    supportFields: '支撑型项目字段',
    compactFields: '紧密型项目字段',
    source: '线索来源渠道',
    leadLevel: '线索等级',
    leadObtainDate: '线索获取日期',
    stage: '商机状态',
    ownerName: '负责人',
    deptName: '分配部门',
    nextFollowTime: '下次跟进'
  }
}

// 字段 key → 枚举字典名的映射（按实体覆盖，未列出的字段按原值展示）
const FIELD_ENUM: Record<string, Record<string, string>> = {
  customer: { customerStatus: 'customerStatus', source: 'customerSource' },
  opportunity: {
    stage: 'opportunityStage',
    source: 'opportunitySource',
    leadLevel: 'leadLevel',
    // 多选数组字段，值形如 [1,2]，由 formatAuditValue 逐项映射为中文
    businessTypes: 'businessTypes'
  }
}

// ==================== 对外函数 ====================

/**
 * 注册某实体的字段中文名映射与（可选）枚举/内联枚举字典
 * 供各业务 mock 模块在自身文件内声明字段标签，避免集中维护造成的并行冲突
 * @param entityType 实体类型
 * @param labels 字段 key → 中文名
 * @param options.enumRefs 字段 key → 全局枚举字典名（复用 ENUM_MAPS）
 * @param options.enumMaps 字段 key → 内联枚举字典（该实体私有的码值→文本）
 */
export function registerEntityFields(
  entityType: string,
  labels: Record<string, string>,
  options?: {
    enumRefs?: Record<string, string>
    enumMaps?: Record<string, Record<string | number, string>>
  }
): void {
  FIELD_LABELS[entityType] = { ...(FIELD_LABELS[entityType] || {}), ...labels }
  if (options?.enumRefs) {
    FIELD_ENUM[entityType] = { ...(FIELD_ENUM[entityType] || {}), ...options.enumRefs }
  }
  // 内联枚举：以 实体type.字段 为键注入全局字典，并在 FIELD_ENUM 建立引用
  if (options?.enumMaps) {
    for (const [field, map] of Object.entries(options.enumMaps)) {
      const enumKey = `${entityType}.${field}`
      ENUM_MAPS[enumKey] = map
      FIELD_ENUM[entityType] = { ...(FIELD_ENUM[entityType] || {}), [field]: enumKey }
    }
  }
}

/**
 * 获取某实体的字段中文名映射
 * @param entityType 实体类型
 */
export function getEntityFieldLabels(entityType: string): Record<string, string> {
  return FIELD_LABELS[entityType] || {}
}

/**
 * 格式化审计字段值为可读文本（枚举转中文、空值转占位符）
 * @param entityType 实体类型
 * @param field 字段 key
 * @param value 原始值
 */
export function formatAuditValue(entityType: string, field: string, value: any): string {
  if (value === null || value === undefined || value === '') return '空'
  const enumName = FIELD_ENUM[entityType]?.[field]
  const enumMap = enumName ? ENUM_MAPS[enumName] : undefined
  // 多选数组枚举字段（如 businessTypes=[1,2]）：逐项转中文再顿号拼接
  // 限定「有枚举映射」才走此分支，无映射的数组仍走下方 JSON 序列化，不影响其他字段的既有输出
  if (Array.isArray(value) && enumMap) {
    if (!value.length) return '空'
    return value.map((v) => enumMap[v] ?? String(v)).join('、')
  }
  // 标量枚举字段转中文
  if (enumMap) {
    return enumMap[value] ?? String(value)
  }
  // 无枚举映射的纯量数组（如 crawlTimes=['02:00','08:00']）用顿号拼接，避免 JSON 序列化的方括号引号噪声
  if (Array.isArray(value)) {
    if (!value.length) return '空'
    return value.map((v) => String(v)).join('、')
  }
  // 其余复合字段（对象）用 JSON 序列化，避免 String() 输出无意义的 "[object Object]"
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
