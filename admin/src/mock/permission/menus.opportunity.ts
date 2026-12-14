/**
 * 商机管理菜单种子：目录、页面与按钮节点。从 menus.business.ts 拆出，避免业务菜单随按钮补齐超过 500 行。
 * 按钮 perms 末段为动作词（roleGrants 按它筛选授权），页面与按钮的 id 编码见 menuIdScheme.ts。
 */
import { dirNode, pageButtons, routePage, type ButtonSpec, type MenuModule } from './menuIdScheme'

const OPPORTUNITY: MenuModule = { dir: 6, base: '/opportunity', perm: 'opportunity' }

// 商机列表：工具栏、行内与详情抽屉的按钮；各入口打开的商机详情统一按这组权限判定。只能在末尾追加
const OPP_LIST_BUTTONS: readonly ButtonSpec[] = [
  ['批量导入', 'import'],
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['新增商机', 'add'],
  ['详情', 'detail'],
  ['调整状态', 'adjust-stage'],
  ['提交转招投标审批', 'submit'],
  ['作废', 'void'],
  ['恢复', 'restore'],
  ['操作日志', 'audit-log'],
  ['编辑', 'edit'],
  ['添加跟进记录', 'follow']
]

// 商机分配：assign 覆盖行内分配 / 调整负责人。只能在末尾追加
const OPP_PENDING_ASSIGN_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['批量分配', 'batch-assign'],
  ['详情', 'detail'],
  ['分配', 'assign'],
  ['操作日志', 'audit-log']
]

// 商机公海池。只能在末尾追加
const OPP_SEA_POOL_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['详情', 'detail'],
  ['认领', 'claim'],
  ['操作日志', 'audit-log']
]

/** 商机管理目录 */
export const opportunityMenu = dirNode({
  id: 6,
  name: '商机管理',
  router: '/opportunity',
  icon: 'Promotion',
  orderNum: 3,
  children: [
    routePage(OPPORTUNITY, 1, 'list', '商机列表', {
      children: pageButtons(OPPORTUNITY, 1, 'list', OPP_LIST_BUTTONS)
    }),
    routePage(OPPORTUNITY, 2, 'pending-assign', '商机分配', {
      children: pageButtons(OPPORTUNITY, 2, 'pending-assign', OPP_PENDING_ASSIGN_BUTTONS)
    }),
    routePage(OPPORTUNITY, 3, 'sea-pool', '公海池', {
      children: pageButtons(OPPORTUNITY, 3, 'sea-pool', OPP_SEA_POOL_BUTTONS)
    })
  ]
})
