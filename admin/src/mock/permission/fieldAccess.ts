/**
 * 按当前会话人员过滤位置字段：不可见的字段从取数结果里去掉，不可编辑的字段标 readonly=1。
 * 多角色取并集：任一启用角色可见即可见、可编辑即可编辑；角色没登记的字段视为可见可编辑。
 * 不过滤的情形：超级管理员（人员编号 1）、未登录、没有启用角色、字段编排设计态（scene=design 且有编排或授权权限）。
 *
 * 依赖方向：本模块只被 mock/index.ts 引用；其他 mock 模块不得 import 本模块。
 */
import { getPersonEnabledRoleIds, isSuperAdminPerson, personHasPerm } from './access'
import { getRoleFieldEntries, type RoleFieldPermEntry } from './roleFieldPerms'
import { sessionPersonId } from './session'

/** 设计态豁免需要的权限：字段编排（数据字典页 / 页面字段编排）与角色授权（配置字段权限要看到全部字段） */
const DESIGN_PERMS = ['system:dictionary:view', 'system:dict-field-layout:view', 'perm:role:assign']

/** 字段对当前人员的生效权限 */
interface FieldAccess {
  visible: boolean
  editable: boolean
}

/** 取数结果里本模块用到的字段属性 */
interface PlacementLike {
  dictCode?: string
  nodeType?: string
  [key: string]: unknown
}

interface LocationParams {
  menu?: unknown
  subPage?: unknown
  subModule?: unknown
  scene?: unknown
}

/** 当前会话人员编号；未登录或认不出人时返回 null（不做字段过滤，登录守卫另行处理） */
function currentPersonId(): number | null {
  try {
    return sessionPersonId()
  } catch {
    return null
  }
}

/**
 * 某位置内受限字段对该人员的合并结果：只返回至少有一个角色登记过的字段，
 * 没出现在结果里的字段可见可编辑
 */
function mergedAccess(roleIds: number[], loc: string): Map<string, FieldAccess> {
  const perRole: Map<string, RoleFieldPermEntry>[] = roleIds.map(
    (rid) =>
      new Map(
        getRoleFieldEntries(rid)
          .filter((e) => `${e.menu}/${e.subPage}/${e.subModule}` === loc)
          .map((e) => [e.dictCode, e])
      )
  )
  const codes = new Set(perRole.flatMap((m) => [...m.keys()]))
  const result = new Map<string, FieldAccess>()
  codes.forEach((code) => {
    // 某角色没登记该字段 = 该角色下可见可编辑，并集后即放开
    const visible = perRole.some((m) => !m.has(code) || m.get(code)!.visible === 1)
    const editable = perRole.some((m) => !m.has(code) || m.get(code)!.editable === 1)
    result.set(code, { visible, editable: visible && editable })
  })
  return result
}

/** 是否布局容器（分组 / 分栏 / 标签页没有字段编码，不受字段权限控制） */
const isContainer = (p: PlacementLike) =>
  !!p.nodeType && p.nodeType !== 'field' && p.nodeType !== 'column'

/**
 * 按当前会话人员的字段权限过滤 fields-by-location 的结果（返回新对象，不改入参）
 * @param result getFieldsByPlacementMock 的返回值
 * @param params 请求参数（menu / subPage / subModule / scene）
 */
export function filterPlacementFieldsForSession<T extends { list?: unknown[] }>(
  result: T,
  params: LocationParams | null | undefined
): T {
  const personId = currentPersonId()
  // 超管恒有全部字段的可见与可编辑权限：任何字段权限都不作用到超管
  if (personId === null || isSuperAdminPerson(personId)) return result
  const { menu, subPage, subModule, scene } = params || {}
  if (scene === 'design' && DESIGN_PERMS.some((perm) => personHasPerm(personId, perm))) {
    return result
  }
  const roleIds = getPersonEnabledRoleIds(personId)
  if (!roleIds.length || !Array.isArray(result?.list)) return result
  const access = mergedAccess(roleIds, `${menu}/${subPage}/${subModule}`)
  if (!access.size) return result
  const list = (result.list as PlacementLike[]).flatMap((item) => {
    const hit = !isContainer(item) && item.dictCode ? access.get(item.dictCode) : undefined
    if (!hit) return [item]
    if (!hit.visible) return []
    return [hit.editable ? item : { ...item, readonly: 1 }]
  })
  return { ...result, list }
}
