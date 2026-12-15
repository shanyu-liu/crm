/**
 * 角色授权种子：按页面路径声明授权，展开成「所属目录 + 页面 + 隐藏子页 + 允许的按钮」的菜单 id。
 * 授权树为 check-strictly，父子节点各自独立勾选回显，所以目录、页面、按钮都要显式落进 menuIds。
 * 超级管理员不靠这里：代码层按人员编号 1 放行全部（currentUser.isSuperAdmin），与角色授权无关。
 */
import { mockMenus } from './menus'
import { flattenMenus } from './menuTree'
import type { MockMenuNode } from './menuIdScheme'
import { withPrereqs } from '@/utils/buttonPrereqs'

/** 一条授权：paths 为目录或页面的 router；actions / exclude 按按钮 perms 末段（动作）筛选 */
export interface GrantRule {
  paths: readonly string[]
  /** 只授这些动作的按钮，缺省授全部按钮 */
  actions?: readonly string[]
  /** 排除这些动作的按钮 */
  exclude?: readonly string[]
}

/**
 * 只读动作：查看、详情、字段配置。
 * 字段配置只改本人列表的列显隐、不改业务数据，随只读授出，否则只读角色连列显隐都调不了
 */
const READ_ACTIONS = ['view', 'detail', 'field-config']
/** 管理查看动作：只读 + 导出 + 操作日志，无增删改 */
const REPORT_ACTIONS = [...READ_ACTIONS, 'export', 'audit-log']
/** 分配类动作 */
const ASSIGN_ACTIONS = ['assign', 'batch-assign']

const BUSINESS_DIRS = ['/clue', '/opportunity', '/bidding', '/contract', '/customer']
const ASSIGN_PAGES = [
  '/clue/pending-assign',
  '/opportunity/pending-assign',
  '/bidding/assign-owner'
]

/**
 * 材料审核、回收站、借阅审批三项治理按钮（411-413）：不随全员通用授出，由角色单独配置。
 * biddingMaterial.ts 按这三个 perms 判定 canAudit / canRecycle / canBorrowApprove
 */
const MATERIAL_GOVERN_ACTIONS = ['audit', 'recycle', 'borrow-approve']

/**
 * 全员通用：工作台；标书材料库、企业资信库授查看与日常操作按钮（上传、下载、借阅申请、资信维护等），
 * 与补按钮前全员可用的现状一致，治理按钮除外；需要收紧的角色在角色授权里取消勾选
 */
const COMMON: GrantRule[] = [
  { paths: ['/workbench'] },
  { paths: ['/bidding/material', '/bidding/credit'], exclude: MATERIAL_GOVERN_ACTIONS }
]

const PROVINCE: GrantRule[] = [{ paths: BUSINESS_DIRS, actions: REPORT_ACTIONS }]
const BRANCH: GrantRule[] = [...PROVINCE, { paths: ASSIGN_PAGES, actions: ASSIGN_ACTIONS }]
const SALES_STAFF: GrantRule[] = [
  {
    paths: [
      '/clue/list',
      '/clue/sea-pool',
      '/opportunity/list',
      '/opportunity/sea-pool',
      '/customer',
      '/bidding/pending-init'
    ],
    exclude: ['delete', ...ASSIGN_ACTIONS]
  }
]
const ANALYST: GrantRule[] = [
  { paths: ['/customer/panorama', '/contract/panorama'], actions: READ_ACTIONS },
  {
    paths: [
      '/clue/list',
      '/opportunity/list',
      '/bidding/list',
      '/contract/list',
      '/customer/archive'
    ],
    actions: [...READ_ACTIONS, 'export']
  }
]

/** 各角色授权口径（停用角色有授权也不生效）；未列出的角色只有通用部分 */
const ROLE_GRANTS: Record<number, GrantRule[]> = {
  // 系统管理员：系统配置、组织、权限；材料审核 / 回收站 / 借阅审批为原有授权，保留不收回
  1: [
    { paths: ['/system-config', '/organization-template', '/permission-template'] },
    { paths: ['/bidding/material', '/bidding/credit'] }
  ],
  2: PROVINCE,
  3: BRANCH,
  4: BRANCH,
  5: SALES_STAFF,
  6: [
    { paths: ['/clue', '/opportunity', '/customer'] },
    { paths: ['/bidding/list', '/bidding/pending-init', '/contract/list', '/contract/panorama'] }
  ],
  7: SALES_STAFF,
  8: [
    { paths: ['/bidding/fee'] },
    {
      paths: [
        '/contract/list',
        '/contract/archive',
        '/contract/panorama',
        '/contract/blank-draft-approval'
      ],
      actions: READ_ACTIONS
    }
  ],
  9: [
    { paths: ['/bidding/list', '/customer/panorama', '/contract/panorama'], actions: READ_ACTIONS }
  ],
  11: ANALYST,
  20: [
    { paths: ['/clue', '/opportunity'] },
    // 只补操作日志、不连带导出：保持该角色原有可见的「操作日志」按钮
    { paths: ['/system-config/region-market-manager'], actions: [...READ_ACTIONS, 'audit-log'] }
  ],
  // 档案归档的「删除」按钮由原「作废」原地改名而来，默认不随整目录授出，需要的角色由管理员单独勾选
  21: [
    { paths: ['/contract/list', '/contract/blank-draft-approval', '/contract/panorama'] },
    { paths: ['/contract/archive'], exclude: ['delete'] }
  ],
  22: [{ paths: ['/bidding'] }],
  23: ANALYST
}

const actionOf = (perms: string) => perms.slice(perms.lastIndexOf(':') + 1)

/** 收集节点自身、隐藏子页与通过筛选的按钮 */
function collect(node: MockMenuNode, rule: GrantRule, out: Set<number>) {
  out.add(node.id)
  node.children?.forEach((child) => {
    if (child.type !== 2) return collect(child, rule, out)
    const action = actionOf(child.perms)
    const allowed = !rule.actions || rule.actions.includes(action)
    if (allowed && !rule.exclude?.includes(action)) out.add(child.id)
  })
}

/** 授权规则展开成菜单 id（含全部上级目录） */
export function expandGrants(rules: readonly GrantRule[]): number[] {
  const all = flattenMenus(mockMenus)
  const byId = new Map(all.map((n) => [n.id, n]))
  const ids = new Set<number>()
  rules.forEach((rule) =>
    rule.paths.forEach((path) => {
      const node = all.find((n) => n.type !== 2 && n.router === path)
      // 种子路径写错时立即暴露，避免角色悄悄少授一页
      if (!node) throw new Error(`角色授权种子引用了不存在的菜单路径：${path}`)
      collect(node, rule, ids)
      let pid = node.parentId
      while (pid) {
        ids.add(pid)
        pid = byId.get(pid)?.parentId ?? null
      }
    })
  )
  return [...ids]
}

/** 角色种子的菜单 id：通用部分 + 该角色口径，再按 utils/buttonPrereqs 补齐前置按钮 */
export function seedRoleMenuIds(roleId: number): number[] {
  return withPrereqs(expandGrants([...COMMON, ...(ROLE_GRANTS[roleId] || [])]), mockMenus)
}
