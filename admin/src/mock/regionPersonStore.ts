// @ts-nocheck
/**
 * 按地区配置人员的通用存储（系统配置）：招投标立项分配接收人、线索分配/商机分配查看范围共用
 * - 一个地区（省级或市级）只对应一名人员，一名人员可对应多个地区；另设一名默认人员兜底
 * - 匹配口径：先市级（省+市精确）后省级，匹配到的人员不可用视为未匹配、继续向上一级；
 *   都未匹配取默认人员，默认人员未设置或不可用时无人
 * - 可用 = 已启用；传了 requiredMenuPath 时还须有该菜单权限（超管恒有），保存与匹配同一口径
 * 各页面差异（实体类型、人员字段键、人员名称、种子、默认人员初始值、所需菜单）由 createRegionPersonStore 参数传入
 */
import {
  getUserNameByIdMock,
  isUserActiveMock,
  backfillPersonIdsByUniqueName
} from './organization'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { seedCreatorName } from './seedCreators'
// access 只读角色授权数据，不反向依赖本模块；只在函数体内调用
import { personHasMenu } from './permission/access'
// currentUser 只依赖 auditLog/organization，无循环依赖；只在函数体内调用
import { currentUser } from './currentUser'
import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { CHINA_REGIONS, parseRegionPath } from '@/utils/constants/chinaRegion'
import { MAX_PAGE_SIZE } from '@/utils/http/pagination'

/** 默认人员在操作日志中的固定 entityId（单例，无业务主键） */
const DEFAULT_ENTITY_ID = 0

/** 列表未传 pageSize 时的默认每页条数 */
const DEFAULT_PAGE_SIZE = 10

/** 区域展示：市级「省 / 市」，省级「省」 */
function regionLabel(row) {
  return row.city ? `${row.province} / ${row.city}` : row.province
}

/**
 * 校验并规整地区：省须在省市字典内，市须属于该省；
 * 直辖市没有下级城市，市与省同名时按省级处理，与业务区域匹配口径一致
 * @throws 省份无效或城市不属于所选省份时抛错
 */
function normalizeRegion(province, city) {
  const p = String(province || '').trim()
  let c = String(city || '').trim()
  const node = CHINA_REGIONS.find((item) => item.value === p)
  if (!node) throw new Error('请选择有效的省份')
  if (c === p && !node.children?.length) c = ''
  if (c && !node.children?.some((item) => item.value === c)) throw new Error('城市不属于所选省份')
  return { province: p, city: c }
}

function positiveInteger(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

/** 人员姓名：未设置返回空串 */
function nameOf(id) {
  return id ? getUserNameByIdMock(id) || '' : ''
}

/** 人员具备所需菜单权限：未配置 requiredMenuPath 时恒为 true */
function hasRequiredMenu(ctx, id) {
  return !ctx.requiredMenuPath || personHasMenu(id, ctx.requiredMenuPath)
}

/** 人员可用：已启用且具备所需菜单权限（保存校验与匹配同一口径） */
function isUsablePerson(ctx, id) {
  return Boolean(id) && isUserActiveMock(id) && hasRequiredMenu(ctx, id)
}

/** 校验人员可用，返回数值 ID；已停用与缺菜单权限分别提示 */
function assertUsablePerson(ctx, value) {
  const id = Number(value)
  if (!Number.isInteger(id) || !isUserActiveMock(id))
    throw new Error('请选择组织架构中已启用的人员')
  if (!hasRequiredMenu(ctx, id)) throw new Error(`所选人员没有${ctx.requiredMenuName}菜单权限`)
  return id
}

/** 由页面参数建立存储上下文：人员字段键、配置行、自增 ID、默认人员 */
function createContext({
  entity,
  personKey,
  personLabel,
  seeds,
  defaultId = null,
  requiredMenuPath = '',
  requiredMenuName = ''
}) {
  const idKey = `${personKey}Id`
  const rows = seeds.map(([province, city, personId], index) => ({
    id: index + 1,
    province,
    city,
    [idKey]: personId,
    // 演示种子创建人轮流取档案内启用的唯一姓名人员（D88）
    creatorName: seedCreatorName(index),
    createTime: `2026-11-${String(index + 1).padStart(2, '0')} 09:00:00`
  }))
  // 创建人档案编号（D82/D85/D88）：种子只记姓名，按唯一姓名回填；重名或不在档案中的姓名保持 null
  backfillPersonIdsByUniqueName(rows, [['creatorId', 'creatorName']])
  return {
    entity,
    personLabel,
    idKey,
    nameKey: `${personKey}Name`,
    activeKey: `${personKey}Active`,
    hasMenuKey: `${personKey}HasMenu`,
    defaultNameKey: `default${personKey[0].toUpperCase()}${personKey.slice(1)}Name`,
    rows,
    nextId: rows.length + 1,
    defaultId,
    requiredMenuPath,
    requiredMenuName
  }
}

/** 补齐列表列所需的派生值：配置范围、区域文案、人员姓名、在职状态与菜单权限（列由字段编排驱动） */
function withPerson(ctx, row) {
  return {
    ...row,
    scope: row.city ? '市级' : '省级',
    regionText: regionLabel(row),
    [ctx.nameKey]: nameOf(row[ctx.idKey]),
    [ctx.activeKey]: isUserActiveMock(row[ctx.idKey]),
    // 与保存、匹配同一菜单口径；未配置 requiredMenuPath 时恒为 true
    [ctx.hasMenuKey]: hasRequiredMenu(ctx, row[ctx.idKey])
  }
}

/** 查找某地区的配置行（省级配置的市为空串） */
function findRow(ctx, province, city) {
  return ctx.rows.find((row) => row.province === province && row.city === city)
}

/** 任一地区已被其他配置占用时整体拒绝 */
function assertNoConflict(ctx, conflicts) {
  if (!conflicts.length) return
  const text = conflicts
    .map((row) => `${regionLabel(row)}（${nameOf(row[ctx.idKey]) || '-'}）`)
    .join('、')
  const label = ctx.personLabel
  throw new Error(`以下地区已配置${label}：${text}，一个地区只能对应一名${label}`)
}

/** 分页查询：选省列出该省全部配置（含省级与各市级），选市只列该市 */
function listRows(ctx, params = {}) {
  const page = positiveInteger(params.page, 1)
  const pageSize = Math.min(MAX_PAGE_SIZE, positiveInteger(params.pageSize, DEFAULT_PAGE_SIZE))
  const raw = params[ctx.idKey]
  const personId = raw == null || raw === '' ? null : Number(raw)
  // 非法编号（如 'abc'）按未选处理
  const wantedCreator = parsePersonIdParam(params.creatorId)
  const filtered = ctx.rows.filter((row) => {
    const day = String(row.createTime || '').slice(0, 10)
    return (
      (!params.province || row.province === params.province) &&
      (!params.city || row.city === params.city) &&
      (personId == null || row[ctx.idKey] === personId) &&
      // 创建人按档案编号精确匹配（D82），同名两人可区分；编号为空的记录不命中，不按姓名兜底
      (wantedCreator == null || samePersonId(row.creatorId, wantedCreator)) &&
      (!params.startTime || day >= params.startTime) &&
      (!params.endTime || day <= params.endTime)
    )
  })
  const start = (page - 1) * pageSize
  return {
    list: filtered.slice(start, start + pageSize).map((row) => withPerson(ctx, row)),
    pagination: { page, pageSize, total: filtered.length }
  }
}

/** 批量新增：每个地区各生成一条，同一次提交里重复勾选的地区只建一条；任一地区已占用时整体拒绝 */
function createRows(ctx, personId, regions) {
  if (!Array.isArray(regions) || !regions.length) throw new Error('请选择配置区域')
  const seen = new Set()
  const targets = []
  regions.forEach((path) => {
    const region = normalizeRegion(path?.[0], path?.[1])
    const key = `${region.province}/${region.city}`
    if (seen.has(key)) return
    seen.add(key)
    targets.push(region)
  })
  assertNoConflict(ctx, targets.map((t) => findRow(ctx, t.province, t.city)).filter(Boolean))
  // 创建人记姓名与档案编号（D82），非人员时编号为 null
  const { name: creatorName, id: creatorId } = currentUser()
  const createTime = nowDateTime()
  return targets.map((region) => {
    const row = {
      id: ctx.nextId++,
      ...region,
      [ctx.idKey]: personId,
      creatorName,
      creatorId,
      createTime
    }
    ctx.rows.unshift(row)
    recordAudit({
      entityType: ctx.entity,
      entityId: row.id,
      entityName: regionLabel(row),
      action: 'create',
      summary: `新增${ctx.personLabel}配置「${regionLabel(row)}」，${ctx.personLabel}：${nameOf(personId)}`,
      data: withPerson(ctx, row)
    })
    return withPerson(ctx, row)
  })
}

/** 单条编辑：创建人/创建时间不变，改后地区与其他配置冲突时拒绝 */
function updateRow(ctx, id, personId, data) {
  const index = ctx.rows.findIndex((row) => row.id === id)
  if (index < 0) throw new Error(`${ctx.personLabel}配置不存在`)
  const region = normalizeRegion(data.province, data.city)
  assertNoConflict(
    ctx,
    ctx.rows.filter(
      (row) => row.id !== id && row.province === region.province && row.city === region.city
    )
  )
  const before = ctx.rows[index]
  const row = { ...before, ...region, [ctx.idKey]: personId }
  ctx.rows.splice(index, 1, row)
  recordUpdate(ctx.entity, id, regionLabel(row), withPerson(ctx, before), withPerson(ctx, row), {
    summary: `编辑${ctx.personLabel}配置「${regionLabel(row)}」`
  })
  return withPerson(ctx, row)
}

/** 删除单条配置；不存在时抛错 */
function removeRow(ctx, id) {
  const index = ctx.rows.findIndex((row) => row.id === Number(id))
  if (index < 0) throw new Error(`${ctx.personLabel}配置不存在`)
  const [row] = ctx.rows.splice(index, 1)
  recordAudit({
    entityType: ctx.entity,
    entityId: row.id,
    entityName: regionLabel(row),
    action: 'delete',
    summary: `删除${ctx.personLabel}配置「${regionLabel(row)}」`,
    data: withPerson(ctx, row)
  })
}

/** 默认人员：ID、姓名、在职状态与菜单权限 */
function getDefaultPerson(ctx) {
  return {
    [ctx.idKey]: ctx.defaultId,
    [ctx.nameKey]: nameOf(ctx.defaultId),
    [ctx.activeKey]: ctx.defaultId ? isUserActiveMock(ctx.defaultId) : false,
    [ctx.hasMenuKey]: ctx.defaultId ? hasRequiredMenu(ctx, ctx.defaultId) : false
  }
}

/** 设置默认人员：须为可用人员，记操作日志 */
function saveDefaultPerson(ctx, data = {}) {
  const personId = assertUsablePerson(ctx, data[ctx.idKey])
  const label = `默认${ctx.personLabel}`
  const before = { [ctx.defaultNameKey]: nameOf(ctx.defaultId) }
  ctx.defaultId = personId
  recordUpdate(
    ctx.entity,
    DEFAULT_ENTITY_ID,
    label,
    before,
    { [ctx.defaultNameKey]: nameOf(personId) },
    { summary: `设置${label}：${nameOf(personId)}` }
  )
  return getDefaultPerson(ctx)
}

/**
 * 按地区匹配可用人员：先市级后省级，不可用视为未匹配继续向上，都未匹配取默认人员
 * @returns 人员 ID；默认人员也未设置或不可用时返回 null
 */
function matchPerson(ctx, region) {
  const [province = '', city = ''] = parseRegionPath(region)
  const usable = (id) => isUsablePerson(ctx, id)
  const candidates = [
    city ? findRow(ctx, province, city) : null,
    province ? findRow(ctx, province, '') : null
  ]
  const hit = candidates.find((row) => row && usable(row[ctx.idKey]))
  const personId = hit ? hit[ctx.idKey] : ctx.defaultId
  return usable(personId) ? personId : null
}

/**
 * 创建一份按地区配置人员的存储
 * @param options.entity 操作日志实体类型
 * @param options.personKey 人员字段键前缀：receiver → receiverId / receiverName / receiverActive / receiverHasMenu
 * @param options.personLabel 人员名称，如「接收人」「查看人」，用于提示与日志
 * @param options.seeds 演示种子 [省, 市, 人员ID]，省级配置的市为空串
 * @param options.defaultId 默认人员初始值，不传为未设置
 * @param options.requiredMenuPath 人员须具备的菜单路径，不传不校验菜单权限（超管恒有）
 * @param options.requiredMenuName 所需菜单名称，用于缺权限提示，与 requiredMenuPath 同传
 */
export function createRegionPersonStore(options) {
  const ctx = createContext(options)
  registerEntityFields(ctx.entity, {
    province: '省份',
    city: '城市',
    [ctx.nameKey]: ctx.personLabel,
    [ctx.defaultNameKey]: `默认${ctx.personLabel}`
  })
  return {
    list: (params) => listRows(ctx, params),
    save: (data = {}) => {
      const personId = assertUsablePerson(ctx, data[ctx.idKey])
      return data.id
        ? updateRow(ctx, Number(data.id), personId, data)
        : createRows(ctx, personId, data.regions)
    },
    remove: (id) => removeRow(ctx, id),
    getDefault: () => getDefaultPerson(ctx),
    saveDefault: (data) => saveDefaultPerson(ctx, data),
    match: (region) => matchPerson(ctx, region),
    // 候选人员过滤用：与保存、匹配同一可用口径
    isUsable: (id) => isUsablePerson(ctx, id),
    // 操作日志基线派生规格：由各模块按字面量实体名登记（守卫脚本只认首参为字符串字面量的登记调用）
    auditBaseline: {
      records: () => ctx.rows,
      id: (row) => row.id,
      name: (row) => regionLabel(row),
      time: (row) => row.createTime,
      fallbackOperator: '系统管理员',
      summary: (row) => `初始${ctx.personLabel}配置「${regionLabel(row)}」`,
      createMethod: () => '系统初始化'
    }
  }
}
