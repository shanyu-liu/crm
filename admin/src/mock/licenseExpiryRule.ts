// @ts-nocheck
/**
 * 证照到期提醒规则 + 到期待办扫描
 * - 规则按证照类型字典项 id 存储（改名、改编码都不影响已配规则），二级可沿用上级
 * - 进入「截止日前 N 天」窗口或已过期的证照，给创建人、负责人各派一条「到期预警」待办（同一人只派一条；负责人已停用不派）
 * - 证照数据由 enterpriseCredit 顶层注入（bindLicenseExpirySource），本模块不 import 它，避免循环依赖
 */
import { recordAudit } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { addReminderMock, hasReminderBySourceKeyMock, resolveRemindersMock } from './reminder'
// 系统定时检查入口：只依赖 reminder 与 mock 注册表，无循环
import { registerScheduledCheck } from './scheduledChecks'
// 人员档案只在函数体内调用，模块顶层不求值，不会撞 TDZ
import { getUserNameByIdMock, isUserActiveMock } from './organization'
// 人员停用联动：无依赖模块，顶层注册不会撞 TDZ
import { registerUserDeactivateHook } from './userLifecycle'
import { mockDictItems, registerDictItemDeleteHook } from './dict/itemMappingCrud'
import {
  LICENSE_TYPE_DICT,
  getLicenseTypeChain,
  getLicenseTypeItem,
  getLicenseTypePathName
} from './licenseType'

/** 提醒方式：inherit 沿用上级（仅二级及以下可选）/ remind 提前 N 天提醒 / off 不提醒 */
const RULE_MODES = ['inherit', 'remind', 'off']

/** 单例页面级实体 id：日志挂在整张规则表上 */
const RULE_ENTITY_ID = 1
const RULE_ENTITY_NAME = '证照到期提醒规则'
/** 基线时间取模块常量，同 contractExpiryClue：不用当前时间，否则每次查询基线时间都不同 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

/**
 * 规则存储：字典项 id → { mode, advanceDays }；未出现的字典项按「一级不提醒、二级沿用上级」处理
 * 初始天数为拟定值（营业执照 30 / 资质 90 / 安许 90 / 认证 60 / 特种设备 60），可在规则页调整
 */
const mockLicenseExpiryRules = new Map([
  [601, { mode: 'remind', advanceDays: 30 }],
  [602, { mode: 'remind', advanceDays: 90 }],
  [606, { mode: 'remind', advanceDays: 90 }],
  [609, { mode: 'remind', advanceDays: 60 }],
  [613, { mode: 'remind', advanceDays: 60 }]
])

/** 某字典项的规则；未配置时一级默认不提醒、下级默认沿用上级 */
function getRule(item) {
  const stored = mockLicenseExpiryRules.get(item.id)
  if (stored) return stored
  return { mode: item.parentItemId ? 'inherit' : 'off', advanceDays: null }
}

/**
 * 解析证照类型的生效提前天数：沿链路向上找第一个非「沿用上级」的规则
 * @param code 证照类型编码
 * @returns 提前天数；不提醒或类型不存在返回 null
 */
export function resolveLicenseAdvanceDays(code) {
  const item = getLicenseTypeItem(code)
  if (!item) return null
  for (const node of getLicenseTypeChain(item)) {
    const rule = getRule(node)
    if (rule.mode === 'remind') return rule.advanceDays
    if (rule.mode === 'off') return null
  }
  // 链路顶端仍是沿用（上级被删除等异常形态）：没有可沿用的规则，按不提醒处理
  return null
}

/** 规则可读文案，供列表展示与日志前后对比 */
function describeRule(rule) {
  if (rule.mode === 'remind') return `提前 ${rule.advanceDays} 天提醒`
  if (rule.mode === 'inherit') return '沿用上级'
  return '不提醒'
}

/** 证照到期提醒规则树（按字典 licenseType 的层级与排序，含已停用类型） */
export function getLicenseExpiryRuleTreeMock() {
  const items = mockDictItems.filter((it) => it.dictCode === LICENSE_TYPE_DICT)
  const ids = new Set(items.map((it) => it.id))
  const toNodes = (parentId) =>
    items
      // 上级不在本字典（已删除）的字典项挂到顶层，避免整棵子树从规则页消失
      .filter((it) =>
        parentId === null
          ? !it.parentItemId || !ids.has(it.parentItemId)
          : it.parentItemId === parentId
      )
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      .map((it) => {
        const rule = getRule(it)
        const children = toNodes(it.id)
        return {
          itemId: it.id,
          itemCode: it.itemCode,
          itemName: it.itemName,
          pathName: getLicenseTypePathName(it.itemCode),
          isTop: !it.parentItemId,
          status: it.status,
          mode: rule.mode,
          advanceDays: rule.advanceDays,
          effectiveDays: resolveLicenseAdvanceDays(it.itemCode),
          ...(children.length ? { children } : {})
        }
      })
  return toNodes(null)
}
/**
 * 批量保存提醒规则（规则页整表提交）
 * 服务端最终防线：一级类型不能沿用上级；提醒时天数须为 1-365 的整数
 * @param rows [{ itemId, mode, advanceDays }]
 */
export function saveLicenseExpiryRulesMock(rows) {
  if (!Array.isArray(rows)) throw new Error('规则数据格式错误')
  // 先整表校验再落库，避免校验到一半失败时规则只保存了一部分
  const next = rows.map((row) => {
    const item = mockDictItems.find(
      (it) => it.id === Number(row?.itemId) && it.dictCode === LICENSE_TYPE_DICT
    )
    if (!item) throw new Error('证照类型不存在，请刷新后重试')
    if (!RULE_MODES.includes(row.mode)) throw new Error(`「${item.itemName}」的提醒方式无效`)
    if (row.mode === 'inherit' && !item.parentItemId)
      throw new Error(`「${item.itemName}」是一级类型，没有上级可沿用`)
    const days = Number(row.advanceDays)
    if (row.mode === 'remind' && (!Number.isInteger(days) || days < 1 || days > 365))
      throw new Error(`「${item.itemName}」的提前天数需为 1-365 之间的整数`)
    return { item, rule: { mode: row.mode, advanceDays: row.mode === 'remind' ? days : null } }
  })
  const changes = []
  next.forEach(({ item, rule }) => {
    const before = describeRule(getRule(item))
    const after = describeRule(rule)
    mockLicenseExpiryRules.set(item.id, rule)
    if (before !== after)
      changes.push({
        field: item.itemCode,
        label: getLicenseTypePathName(item.itemCode),
        before,
        after
      })
  })
  if (changes.length) {
    recordAudit({
      entityType: 'licenseExpiryRule',
      entityId: RULE_ENTITY_ID,
      entityName: RULE_ENTITY_NAME,
      action: 'update',
      summary: `调整 ${changes.length} 个证照类型的到期提醒`,
      changes
    })
  } else {
    // 用户点了保存就留痕，与 recordUpdate 默认 keepEmpty 同口径
    recordAudit({
      entityType: 'licenseExpiryRule',
      entityId: RULE_ENTITY_ID,
      entityName: RULE_ENTITY_NAME,
      action: 'update',
      summary: '保存（内容无变化）',
      changes: []
    })
  }
  // 规则变了窗口跟着变（与开标提醒规则同口径）：改为不提醒或调小天数后移出窗口的证照，
  // 关闭其未处理待办；再立即扫描，新进入窗口的证照不必等下次打开工作台
  getLicenses().forEach((license) => {
    if (!isLicenseInExpiryWindow(license)) closeLicenseExpiryRemindersMock(license.id)
  })
  scanLicenseExpiryMock()
  return true
}

// 字典项删除后其规则失去宿主，一并清掉
registerDictItemDeleteHook((item) => {
  if (item?.dictCode === LICENSE_TYPE_DICT) mockLicenseExpiryRules.delete(item.id)
})

// 负责人停用或删除后，他名下未处理的到期待办立即关闭（登录不了，待办没人看）；
// 只认负责人的键，创建人的待办不动。作废去重键：重新启用后扫描会再派
registerUserDeactivateHook((personId, reason) => {
  const ownerSuffix = `:owner:${personId}`
  resolveRemindersMock(
    (r) =>
      r.sourceType === 'creditLicense' &&
      Number(r.assigneeId) === personId &&
      String(r.sourceKey || '').endsWith(ownerSuffix),
    (r) => {
      r.sourceKey = `${r.sourceKey}:closed`
    },
    `证照负责人已${reason === 'delete' ? '删除' : '停用'}，到期待办自动关闭为「已完成」`
  )
})

registerAuditBaseline('licenseExpiryRule', {
  records: () => [{ id: RULE_ENTITY_ID }],
  id: () => RULE_ENTITY_ID,
  name: () => RULE_ENTITY_NAME,
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置证照到期提醒规则',
  createMethod: () => '系统初始化'
})

// ==================== 到期待办扫描 ====================

/** 证照数据源：由 enterpriseCredit 顶层注入，扫描只在函数体内读取 */
let getLicenses = () => []

/** 证照扫描件所在页面：待办「去处理」跳转用 */
const LICENSE_PAGE_PATH = '/bidding/credit'

/**
 * 注入证照数据源并注册待办扫描器（enterpriseCredit 顶层调用一次）
 * @param getter 返回证照数组（原始种子，licenseType 为字典项编码）
 */
export function bindLicenseExpirySource(getter) {
  if (typeof getter === 'function') getLicenses = getter
  // 证照到期属系统定时检查：读取待办与相关列表前由统一入口执行，不再只挂在待办读取上
  registerScheduledCheck(scanLicenseExpiryMock)
}

/** 'YYYY-MM-DD' → 本地零点时间戳，格式不对返回 NaN */
function dateOnly(str) {
  const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : NaN
}

/**
 * 证照到期待办的接收人与去重键：创建人一份；负责人与创建人不是同一人时再给负责人一份
 * 同一张证照同一个截止日每人只派一次；续期后截止日变了、换了负责人，到窗口时重新派
 * 创建人沿用原键格式（存量待办不重派），负责人的键带上人员编号，换人后旧负责人的键不再保留
 * @param license 证照原始记录
 */
export function licenseExpiryTargets(license) {
  const base = `creditLicense:${license.id}:${license.validEnd}`
  const targets = []
  // 证照的上传人即创建人；姓名与负责人同口径按档案实时取，取不到用上传人姓名兜底
  if (license.creatorId) {
    targets.push({
      id: license.creatorId,
      name: getUserNameByIdMock(license.creatorId) || license.uploader || '',
      key: base
    })
  }
  const ownerId = license.ownerId
  // 停用的负责人不再派新待办（停用后登录不了，待办没人看）；停用时他名下未处理的待办立即关闭（见上方联动）
  if (ownerId && Number(ownerId) !== Number(license.creatorId) && isUserActiveMock(ownerId)) {
    targets.push({
      id: Number(ownerId),
      // 姓名按档案实时取，人员改名后新派的待办跟随
      name: getUserNameByIdMock(ownerId) || license.ownerName || '',
      key: `${base}:owner:${ownerId}`
    })
  }
  return targets
}

/**
 * 扫描全部证照，给进入提醒窗口（含已过期）且未派过的证照创建人、负责人派「到期预警」待办
 * 无截止日、类型不提醒的证照跳过；创建人、负责人都没有时不派
 */
export function scanLicenseExpiryMock() {
  const d = new Date()
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  getLicenses().forEach((license) => {
    const end = dateOnly(license.validEnd)
    if (Number.isNaN(end)) return
    const advanceDays = resolveLicenseAdvanceDays(license.licenseType)
    if (advanceDays == null) return
    // 四舍五入抵消夏令时造成的非整天差
    const remaining = Math.round((end - today) / 86400000)
    if (remaining > advanceDays) return
    const when =
      remaining < 0
        ? `已于 ${license.validEnd} 过期`
        : `将于 ${license.validEnd} 到期（剩 ${remaining} 天）`
    licenseExpiryTargets(license).forEach((target) => {
      if (hasReminderBySourceKeyMock(target.key)) return
      addReminderMock({
        type: '到期预警',
        content: `证照「${license.licenseName}」${when}，请及时续期`,
        project: license.subjectName || '',
        deadline: `${license.validEnd} 23:59`,
        assigner: '系统提醒',
        assigneeId: target.id,
        assigneeName: target.name,
        priority: remaining <= 7 ? 'high' : 'medium',
        path: LICENSE_PAGE_PATH,
        sourceType: 'creditLicense',
        sourceId: license.id,
        sourceKey: target.key
      })
    })
  })
}

/**
 * 证照当前是否在提醒窗口内（含已过期）：有截止日且类型规则为提醒
 * @param license 证照原始记录
 */
export function isLicenseInExpiryWindow(license) {
  const end = dateOnly(license?.validEnd)
  const advanceDays = resolveLicenseAdvanceDays(license?.licenseType)
  if (Number.isNaN(end) || advanceDays == null) return false
  const d = new Date()
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((end - today) / 86400000) <= advanceDays
}

/**
 * 关闭某张证照未处理的到期待办
 * 自动关闭时作废去重键：否则截止日改走再改回原值，扫描会把这条系统关闭的记录当成「已派过」而不再派
 * @param licenseId 证照 id
 * @param keepLicense 仍在窗口内时传保存后的证照：保留其当前创建人、负责人同截止日的待办
 *   （换了负责人时旧负责人的待办随之关闭）；不传则全部关闭（删除证照、移出窗口）
 */
export function closeLicenseExpiryRemindersMock(licenseId, keepLicense) {
  const keepKeys = new Set(keepLicense ? licenseExpiryTargets(keepLicense).map((t) => t.key) : [])
  return resolveRemindersMock(
    (r) =>
      r.sourceType === 'creditLicense' && r.sourceId === licenseId && !keepKeys.has(r.sourceKey),
    (r) => {
      r.sourceKey = `${r.sourceKey}:closed`
    }
  )
}
