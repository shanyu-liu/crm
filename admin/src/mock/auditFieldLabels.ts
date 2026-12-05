// @ts-nocheck
/**
 * 审计字段中文名映射与枚举值格式化
 * - 为每个实体维护「字段 key → 中文名」，仅映射业务字段（内部辅助字段不映射即被差异计算忽略）
 * - 枚举字段提供格式化器，把码值转成可读文本（如 customerStatus: 2 → 合作客户）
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
  // 与 api/opportunity.ts 的 stageTagMap 对齐（原映射停在 6 且 4/5 错位，日志会显示错误状态名）
  opportunityStage: {
    1: '待跟进',
    2: '跟进中',
    3: '谈判中',
    4: '转招投标',
    5: '已赢单',
    6: '已输单',
    7: '已终止',
    8: '作废'
  },
  opportunitySource: { 1: '客户转介绍', 3: '线下展会', 4: '其他', 5: '线索转化' },
  leadLevel: { A: 'A 级（高价值）', B: 'B 级（中价值）', C: 'C 级（低价值）' },
  businessTypes: { 1: '支撑型项目', 2: '紧密型项目' }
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
    industryLine: '行业线',
    level: '客户层级',
    // 关联对象只登记名称侧，不登记 parentId/departmentId/ownerId：
    // 编辑表单 id 与名称两侧一起提交，两侧都登记会让同一次变更出两行同名标签
    // （「所属部门: 3 → 5」加「所属部门: 研发部 → 市场部」），
    // snapshotFields 遍历标签键，新建/删除快照里也会同一字段重复两行。
    // 代价是 recordUpdate 的 after 必须传更新后的记录而非请求体——
    // parentName 只在 mock 里由 parentId 反查算出，请求体里没有这个键（见 updateCustomerMock）。
    departmentName: '所属部门',
    ownerName: '客户经理',
    deliveryOwnerNames: '交付负责人',
    customerGrade: '客户等级',
    source: '客户来源',
    // 非国企补充信息（所属类别≠国企 时录入）。附件字段（attachments / taxClearanceFiles）
    // 由 customer.ts 自行登记：formatAuditValue 对对象数组按 name 拼接，前后值可读
    establishDate: '公司成立时间',
    taxClearanceStatus: '无欠税证明',
    taxClearanceReason: '无证明原因',
    soeProjectExperience: '是否承接过国企项目',
    soeProjectExample: '国企项目举例',
    clientPartyAName: '客户单位的甲方客户名称',
    hrServiceDemand: '人力资源服务业务需求',
    budgetInfo: '资金预算情况',
    competitionInfo: '竞争情况',
    cooperationInfo: '合作情况',
    parentName: '上级客户',
    remark: '备注'
  },
  opportunity: {
    name: '商机名称',
    customerName: '客户单位',
    contactName: '联系人姓名',
    contactPhone: '联系人电话',
    contactAddress: '联系地址',
    businessRegion: '区域',
    industryLine: '所属行业线',
    relatedTenderUrl: '招投标项目',
    budget: '商机金额(万元)',
    businessTypes: '项目类型',
    supportFields: '支撑型项目字段',
    compactFields: '紧密型项目字段',
    source: '商机来源',
    leadLevel: '商机等级',
    leadObtainDate: '商机获取日期',
    stage: '商机状态',
    ownerName: '负责人',
    deptName: '分配部门',
    nextFollowTime: '下次跟进',
    voidReason: '作废原因',
    sourceClueName: '来源线索',
    sourceRefName: '溯源记录',
    sourceRefCode: '溯源编号'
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
  // 无枚举映射的纯量数组（如 crawlTimes=['02:00','08:00']）用顿号拼接，避免 JSON 序列化的方括号引号噪声；
  // 对象数组（如附件 [{name,size}]）优先取 name，否则 String() 会输出 "[object Object]"
  if (Array.isArray(value)) {
    if (!value.length) return '空'
    return value
      .map((v) => (v && typeof v === 'object' ? (v.name ?? JSON.stringify(v)) : String(v)))
      .join('、')
  }
  // 其余复合字段（对象）用 JSON 序列化，避免 String() 输出无意义的 "[object Object]"
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/** 单个字段的变更差异（与 auditLog.ts 的 AuditFieldChange 同构，此处独立声明避免反向依赖） */
export interface AuditSnapshotChange {
  field: string
  label: string
  before: string
  after: string
}

/**
 * 把一条完整业务记录摊平成字段级明细
 * - 用于 create（记录「创建了什么数据」）与 delete（留档「删除前是什么数据」）
 * - 只取已在本模块登记中文名的字段，未登记字段视为内部辅助字段不入日志
 * - 跳过空值：新建时大量选填字段为空，全列出来会把有效信息淹没
 *
 * 放在本模块而非 auditLog.ts：基线派生（auditBaseline.ts）也要用它，
 * 而 auditLog.ts 正向 import auditBaseline，从那边取会成环。
 *
 * @param entityType 实体类型
 * @param record 业务记录对象
 * @param direction after=创建（值落在变更后列）/ before=删除（值落在变更前列）
 * @param exclude 不纳入快照的字段 key（如状态字段由状态变更日志单独承载，见 AuditBaselineSpec.snapshotExclude）
 */
export function snapshotFields(
  entityType: string,
  record: Record<string, any>,
  direction: 'after' | 'before' = 'after',
  exclude?: readonly string[]
): AuditSnapshotChange[] {
  if (!record) return []
  const labels = getEntityFieldLabels(entityType)
  const skip = exclude && exclude.length ? new Set(exclude) : null
  const out: AuditSnapshotChange[] = []
  for (const key of Object.keys(labels)) {
    if (skip?.has(key)) continue
    const raw = record[key]
    if (raw === null || raw === undefined || raw === '') continue
    // 空数组同样视为无内容（如未上传附件），避免快照里出现一行「空」
    if (Array.isArray(raw) && !raw.length) continue
    const text = formatAuditValue(entityType, key, raw)
    out.push({
      field: key,
      label: labels[key],
      before: direction === 'before' ? text : '',
      after: direction === 'after' ? text : ''
    })
  }
  return out
}
