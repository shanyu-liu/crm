/**
 * 角色字段权限：按「位置（菜单 / 子页面 / 子模块）+ 字段编码」记录某角色对字段的可见、可编辑。
 * 没有持久化，按角色种子现算（与 roleGrants 同风格）；运行时修改只保存在内存里。
 * 只存受限条目：未登记的字段默认可见可编辑，没有配置字段权限的角色等于全部可见可编辑。
 * 超级管理员不靠这里：fieldAccess.ts 按人员编号 1 直接放行，任何条目都作用不到超管。
 *
 * 依赖方向：本模块只被 mock/index.ts 与 ./fieldAccess 引用。
 */
import { recordAudit } from '../auditLog'
import { mockFieldPlacements } from '../dict/fieldPlacements'
import { mockRoles } from './roleSeeds'

/** 一条字段权限：visible / editable 取 1 或 0；不可见必不可编辑 */
export interface RoleFieldPermEntry {
  menu: string
  subPage: string
  subModule: string
  /** 字段编码：前端按 fieldKey 映射到记录里的数据键 */
  dictCode: string
  visible: 0 | 1
  editable: 0 | 1
}

/** 位置绑定里用到的几个属性（种子文件未带类型，这里只声明用到的部分） */
interface PlacementRef {
  menu?: string
  subPage?: string
  subModule?: string
  dictCode?: string
  nodeType?: string
}

/**
 * 各角色的字段权限种子：默认不预置任何限制，保证上线字段权限后现有页面不缺字段。
 * 需要演示限制时在这里按角色补条目即可
 */
const ROLE_FIELD_SEEDS: Record<number, RoleFieldPermEntry[]> = {}

/** 角色 id → 受限条目（模块求值时按种子现算） */
const store = new Map<number, RoleFieldPermEntry[]>()
mockRoles.forEach((role) => store.set(role.id, [...(ROLE_FIELD_SEEDS[role.id] || [])]))

const entryKey = (e: Pick<RoleFieldPermEntry, 'menu' | 'subPage' | 'subModule' | 'dictCode'>) =>
  `${e.menu}/${e.subPage}/${e.subModule}/${e.dictCode}`

/** 已绑定到位置的字段 / 列（布局容器没有字段编码，不参与字段权限） */
function boundFieldKeys(): Set<string> {
  const keys = new Set<string>()
  ;(mockFieldPlacements as unknown as PlacementRef[]).forEach((p) => {
    const isField = !p.nodeType || p.nodeType === 'field' || p.nodeType === 'column'
    if (isField && p.menu && p.subPage && p.subModule && p.dictCode) {
      keys.add(entryKey(p as RoleFieldPermEntry))
    }
  })
  return keys
}

function roleOf(roleId: unknown) {
  const id = Number(roleId)
  const role = Number.isFinite(id) ? mockRoles.find((r) => r.id === id) : undefined
  if (!role) throw new Error('角色不存在')
  return role
}

const isFlag = (v: unknown) => v === 0 || v === 1 || v === '0' || v === '1'
const nonBlank = (v: unknown) => typeof v === 'string' && v.trim() !== ''

/** 校验并归一单条入参：格式不对直接报错，不静默丢弃 */
function normalizeEntry(raw: unknown, bound: Set<string>): RoleFieldPermEntry {
  const e = (raw || {}) as Record<string, unknown>
  const located = ['menu', 'subPage', 'subModule', 'dictCode'].every((k) => nonBlank(e[k]))
  if (!located || !isFlag(e.visible) || !isFlag(e.editable)) {
    throw new Error('字段权限格式错误')
  }
  const entry: RoleFieldPermEntry = {
    menu: String(e.menu),
    subPage: String(e.subPage),
    subModule: String(e.subModule),
    dictCode: String(e.dictCode),
    visible: Number(e.visible) === 1 ? 1 : 0,
    editable: Number(e.editable) === 1 ? 1 : 0
  }
  if (!bound.has(entryKey(entry))) {
    throw new Error(`字段「${entry.dictCode}」未绑定到该位置，无法设置字段权限`)
  }
  // 不可见的字段谈不上可编辑
  if (!entry.visible) entry.editable = 0
  return entry
}

/**
 * 某角色的受限字段条目（副本）；供 fieldAccess 合并与角色页回显
 * @param roleId 角色 id
 */
export function getRoleFieldEntries(roleId: number): RoleFieldPermEntry[] {
  return (store.get(roleId) || []).map((e) => ({ ...e }))
}

/**
 * GET /admin/sys/role/getFieldPerms/:id：角色的受限字段条目，未列出的字段可见可编辑
 * @param roleId 角色 id
 */
export function getRoleFieldPermsMock(roleId: unknown): RoleFieldPermEntry[] {
  // 只回显仍绑定在位置上的条目：字段被移出位置后，旧条目不再回显，角色页整体保存时也不会因它报错
  const bound = boundFieldKeys()
  return getRoleFieldEntries(roleOf(roleId).id).filter((e) => bound.has(entryKey(e)))
}

/**
 * POST /admin/sys/role/setFieldPerms：整体覆盖角色的字段权限。
 * 可见且可编辑的条目等于默认值，不落存储；同一字段重复传入时以最后一条为准
 * @param roleId 角色 id
 * @param perms 字段权限条目
 */
export function setRoleFieldPermsMock(roleId: unknown, perms: unknown): boolean {
  const role = roleOf(roleId)
  if (!Array.isArray(perms)) throw new Error('字段权限格式错误')
  const bound = boundFieldKeys()
  const next = new Map<string, RoleFieldPermEntry>()
  perms.forEach((raw) => {
    const entry = normalizeEntry(raw, bound)
    const key = entryKey(entry)
    next.delete(key)
    if (!entry.visible || !entry.editable) next.set(key, entry)
  })
  const before = new Set((store.get(role.id) || []).map(entryKey))
  const after = [...next.values()]
  store.set(role.id, after)
  const added = after.filter((e) => !before.has(entryKey(e))).length
  const kept = after.length - added
  recordAudit({
    entityType: 'role',
    entityId: role.id,
    entityName: role.roleName,
    action: 'assign',
    summary: `角色「${role.roleName}」分配字段权限（受限字段 ${after.length} 项，其中新增 ${added} 项、沿用 ${kept} 项，原有 ${before.size} 项）`
  })
  return true
}
