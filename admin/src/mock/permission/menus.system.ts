/**
 * 系统菜单种子：系统配置、组织管理、权限管理 3 个目录及页面。
 * router / viewPath 与 src/router/modules 下对应路由逐条一致；
 * 目录 8 isShow=1、目录 9 orderNum=9，对齐 auditSeed 第 57、142 条日志的 after 值。
 */
import {
  LEGACY_SEED_TIME,
  buttonNode,
  dirNode,
  pageButtons,
  routePage,
  type ButtonSpec,
  type MenuModule,
  type MockMenuNode
} from './menuIdScheme'

const SYSTEM: MenuModule = { dir: 10, base: '/system-config', perm: 'system' }
const ORG: MenuModule = {
  dir: 8,
  base: '/organization-template',
  perm: 'org',
  viewBase: '/organization'
}
const PERM: MenuModule = {
  dir: 9,
  base: '/permission-template',
  perm: 'perm',
  viewBase: '/permission'
}

/** 首批预置的旧节点沿用原 id 与原始时间 */
const legacy = (id: number, icon: string) => ({ id, icon, time: LEGACY_SEED_TIME })

// B16：爬虫配置、区域市场人员映射、线索分配规则、合同主体、投标单位主体的按钮清单。
// 按钮 id 按清单顺序编码，只能在末尾追加。区域市场人员映射已按 READ_ACTIONS 授给角色 20，
// 其写按钮不得使用 view / detail / field-config，以免该角色多拿写权限。系统操作日志页只有查询，不设按钮
const CRAWLER_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['字段配置', 'field-config'],
  ['新增平台配置', 'add'],
  ['详情', 'detail'],
  ['编辑', 'edit'],
  ['启用/停用', 'enable'],
  ['删除', 'delete'],
  ['查看密码', 'view-password'],
  ['操作日志', 'audit-log']
]
const REGION_MARKET_MANAGER_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['操作日志', 'audit-log'],
  ['新增映射', 'add'],
  ['编辑', 'edit'],
  ['删除', 'delete']
]
const ASSIGN_RULE_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['操作日志', 'audit-log'],
  ['新增地域组', 'add'],
  ['编辑', 'edit'],
  ['启用/停用', 'enable'],
  ['删除', 'delete']
]
/** 合同主体、投标单位主体共用的按钮清单 */
const subjectButtons = (label: string): ButtonSpec[] => [
  ['导出', 'export'],
  ['批量导入', 'import'],
  ['字段配置', 'field-config'],
  [`新增${label}`, 'add'],
  ['编辑', 'edit'],
  ['启用/停用', 'enable'],
  ['删除', 'delete'],
  ['操作日志', 'audit-log']
]

// B17：数据字典、页面字段编排、查看范围、立项分配接收人与 6 个规则页的按钮清单（只能在末尾追加）。
// 字典项 / 枚举映射 / 位置配置三个弹窗被字典页与编排页复用，两页用同一组动作词，弹窗按所在页取权限
const DICTIONARY_BUTTONS: readonly ButtonSpec[] = [
  ['新增字段定义', 'add'],
  ['编辑字段定义', 'edit'],
  ['删除字段定义', 'delete'],
  ['维护字典项', 'item'],
  ['维护枚举映射', 'mapping'],
  ['字段位置配置', 'placement'],
  ['导出 Excel', 'export'],
  ['操作日志', 'audit-log']
]
/** 编排页：画布增删排序、新增分组、属性保存、列表列保存统一归 edit */
const FIELD_LAYOUT_BUTTONS: readonly ButtonSpec[] = [
  ['编排字段', 'edit'],
  ['联动规则', 'linkage'],
  ['维护字典项', 'item'],
  ['维护枚举映射', 'mapping'],
  ['字段位置配置', 'placement'],
  ['导出 Excel', 'export'],
  ['操作日志', 'audit-log']
]
/** 线索 / 商机查看范围、立项分配接收人三页同构，共用按钮清单 */
const scopeButtons = (target: string): ButtonSpec[] => [
  [`设置默认${target}`, 'set-default'],
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['操作日志', 'audit-log'],
  [`新增${target}配置`, 'add'],
  ['编辑', 'edit'],
  ['删除', 'delete']
]
/** 单例规则页：保存配置（含证照规则行内自动保存、规则页内的字段转换配置启停）归 edit */
const RULE_BUTTONS: readonly ButtonSpec[] = [
  ['保存配置', 'edit'],
  ['操作日志', 'audit-log']
]

// 页面字段编排是数据字典的下级隐藏页（路由 isHide），从字典页按钮进入
const dictFieldLayout = routePage(SYSTEM, 17, 'dict-field-layout', '页面字段编排', {
  isShow: 0,
  viewPath: '/system-config/dictionary/field-layout/index.vue',
  children: pageButtons(SYSTEM, 17, 'dict-field-layout', FIELD_LAYOUT_BUTTONS)
})

const systemMenu = dirNode({
  id: 10,
  name: '系统配置',
  router: '/system-config',
  icon: 'Setting',
  orderNum: 7,
  time: LEGACY_SEED_TIME,
  children: [
    routePage(SYSTEM, 1, 'crawler', '爬虫配置', {
      viewPath: '/crawler-config/index.vue',
      children: pageButtons(SYSTEM, 1, 'crawler', CRAWLER_BUTTONS)
    }),
    routePage(SYSTEM, 2, 'dictionary', '数据字典', {
      ...legacy(101, 'Collection'),
      children: [...pageButtons(SYSTEM, 2, 'dictionary', DICTIONARY_BUTTONS), dictFieldLayout]
    }),
    routePage(SYSTEM, 3, 'region-market-manager', '区域与市场人员映射关系', {
      children: pageButtons(SYSTEM, 3, 'region-market-manager', REGION_MARKET_MANAGER_BUTTONS)
    }),
    routePage(SYSTEM, 4, 'bidding-assign-receiver', '招投标立项分配接收人', {
      children: pageButtons(SYSTEM, 4, 'bidding-assign-receiver', scopeButtons('接收人'))
    }),
    routePage(SYSTEM, 5, 'clue-view-scope', '线索分配查看范围', {
      children: pageButtons(SYSTEM, 5, 'clue-view-scope', scopeButtons('查看人'))
    }),
    routePage(SYSTEM, 6, 'opportunity-view-scope', '商机分配查看范围', {
      children: pageButtons(SYSTEM, 6, 'opportunity-view-scope', scopeButtons('查看人'))
    }),
    routePage(SYSTEM, 7, 'assign-rule', '线索分配规则', {
      children: pageButtons(SYSTEM, 7, 'assign-rule', ASSIGN_RULE_BUTTONS)
    }),
    routePage(SYSTEM, 8, 'audit-log', '系统操作日志', legacy(102, 'Document')),
    routePage(SYSTEM, 9, 'contract-subject', '合同主体', {
      children: pageButtons(SYSTEM, 9, 'contract-subject', subjectButtons('合同主体'))
    }),
    routePage(SYSTEM, 10, 'bidding-unit-subject', '投标单位主体', {
      children: pageButtons(SYSTEM, 10, 'bidding-unit-subject', subjectButtons('投标单位主体'))
    }),
    routePage(SYSTEM, 11, 'expiry-clue-rule', '合同到期线索规则', {
      children: pageButtons(SYSTEM, 11, 'expiry-clue-rule', RULE_BUTTONS)
    }),
    routePage(SYSTEM, 12, 'bidding-loss-clue-rule', '招投标未中标线索规则', {
      children: pageButtons(SYSTEM, 12, 'bidding-loss-clue-rule', RULE_BUTTONS)
    }),
    routePage(SYSTEM, 13, 'stale-lead-release-rule', '超时释放规则', {
      children: pageButtons(SYSTEM, 13, 'stale-lead-release-rule', RULE_BUTTONS)
    }),
    routePage(SYSTEM, 14, 'license-expiry-rule', '证照到期提醒规则', {
      children: pageButtons(SYSTEM, 14, 'license-expiry-rule', RULE_BUTTONS)
    }),
    routePage(SYSTEM, 15, 'bidding-open-remind-rule', '开标提醒规则', {
      children: pageButtons(SYSTEM, 15, 'bidding-open-remind-rule', RULE_BUTTONS)
    }),
    routePage(SYSTEM, 16, 'renewal-window-rule', '续标认定规则', {
      children: pageButtons(SYSTEM, 16, 'renewal-window-rule', RULE_BUTTONS)
    })
  ]
})

/** 旧 id 按钮：沿用原 id、原名称与原始时间 */
const legacyButton = (seq: number, id: number, name: string, perms: string, orderNum: number) =>
  buttonNode(null, seq, { id, name, perms, orderNum, time: LEGACY_SEED_TIME })

/**
 * 在旧 id 按钮之后追加新按钮：按钮序从 from 起，id 按 buttonId 编码。
 * 只能在清单末尾追加，调整顺序会改变 id，已授权的角色会丢按钮
 */
const appendButtons = (
  mod: MenuModule,
  seq: number,
  path: string,
  from: number,
  specs: readonly ButtonSpec[]
) =>
  specs.map(([name, action], i) =>
    buttonNode(mod, seq, { name, perms: `${mod.perm}:${path}:${action}`, orderNum: from + i })
  )

/** 组织、权限页面的通用按钮清单：启停开关归 edit，批量删除归 delete */
const crudButtons = (label: string): ButtonSpec[] => [
  [`新增${label}`, 'add'],
  [`编辑${label}`, 'edit'],
  [`删除${label}`, 'delete'],
  ['导出', 'export'],
  ['字段配置', 'field-config'],
  ['操作日志', 'audit-log']
]

const organizationMenu = dirNode({
  id: 8,
  name: '组织管理',
  router: '/organization-template',
  icon: 'OfficeBuilding',
  orderNum: 8,
  time: LEGACY_SEED_TIME,
  children: [
    routePage(ORG, 1, 'department', '部门管理', {
      ...legacy(81, 'Share'),
      children: pageButtons(ORG, 1, 'department', crudButtons('部门'))
    }),
    routePage(ORG, 2, 'user', '用户管理', {
      ...legacy(82, 'User'),
      children: [
        legacyButton(2, 821, '新增用户', 'org:user:add', 1),
        legacyButton(2, 822, '编辑用户', 'org:user:edit', 2),
        legacyButton(2, 823, '删除用户', 'org:user:delete', 3),
        // 状态开关、设置岗位 / 角色归 edit，批量删除归 delete
        ...appendButtons(ORG, 2, 'user', 4, [
          ['导入用户', 'import'],
          ['导出', 'export'],
          ['字段配置', 'field-config'],
          ['操作日志', 'audit-log']
        ])
      ]
    }),
    routePage(ORG, 3, 'position', '岗位管理', {
      ...legacy(83, 'Postcard'),
      children: pageButtons(ORG, 3, 'position', crudButtons('岗位'))
    })
  ]
})

const permissionMenu = dirNode({
  id: 9,
  name: '权限管理',
  router: '/permission-template',
  icon: 'Lock',
  orderNum: 9,
  time: LEGACY_SEED_TIME,
  children: [
    routePage(PERM, 1, 'role', '角色管理', {
      ...legacy(91, 'Avatar'),
      children: [
        legacyButton(1, 911, '新增角色', 'perm:role:add', 1),
        legacyButton(1, 912, '分配权限', 'perm:role:assign', 2),
        legacyButton(1, 913, '删除角色', 'perm:role:delete', 3),
        // 编辑角色（含启停）接口按 perm:role:edit 拦，分配菜单 / 字段权限仍按 perm:role:assign
        ...appendButtons(PERM, 1, 'role', 4, [
          ['编辑角色', 'edit'],
          ['导出', 'export'],
          ['字段配置', 'field-config'],
          ['操作日志', 'audit-log']
        ])
      ]
    }),
    // 菜单增删改按 perm:menu:add / edit / delete 拦，显示开关归 edit
    routePage(PERM, 2, 'menu', '菜单管理', {
      ...legacy(92, 'Menu'),
      children: pageButtons(PERM, 2, 'menu', crudButtons('菜单'))
    })
  ]
})

/** 系统目录，顺序与 routeModules 一致 */
export const systemMenus: MockMenuNode[] = [systemMenu, organizationMenu, permissionMenu]
