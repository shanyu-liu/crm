/**
 * 线索管理菜单种子：目录、页面与按钮节点。从 menus.business.ts 拆出，避免业务菜单随按钮补齐超过 500 行。
 * 按钮 perms 末段为动作词（roleGrants 按它筛选授权），页面与按钮的 id 编码见 menuIdScheme.ts。
 */
import { dirNode, pageButtons, routePage, type ButtonSpec, type MenuModule } from './menuIdScheme'

const CLUE: MenuModule = { dir: 5, base: '/clue', perm: 'clue' }

// 线索列表：工具栏、行内与详情抽屉的按钮；详情抽屉在各入口统一按这组权限判定。只能在末尾追加
const CLUE_LIST_BUTTONS: readonly ButtonSpec[] = [
  ['批量导入', 'import'],
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['新增线索', 'add'],
  ['详情', 'detail'],
  ['转商机', 'convert'],
  ['作废', 'void'],
  ['恢复有效', 'restore'],
  ['操作日志', 'audit-log'],
  ['编辑', 'edit'],
  ['添加跟进记录', 'follow']
]

// 爬虫线索审核：audit 覆盖行内标记有效 / 标记无效 / 重新标记有效；batch-audit 覆盖两个批量按钮。只能在末尾追加
const CLUE_CRAWLER_AUDIT_BUTTONS: readonly ButtonSpec[] = [
  ['批量审核', 'batch-audit'],
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['详情', 'detail'],
  ['审核', 'audit'],
  ['操作日志', 'audit-log']
]

// 线索分配：assign 覆盖行内分配 / 调整负责人。只能在末尾追加
const CLUE_PENDING_ASSIGN_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['批量分配', 'batch-assign'],
  ['详情', 'detail'],
  ['分配', 'assign'],
  ['操作日志', 'audit-log']
]

// 公海池。只能在末尾追加
const CLUE_SEA_POOL_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['详情', 'detail'],
  ['认领', 'claim'],
  ['操作日志', 'audit-log']
]

/** 线索管理目录 */
export const clueMenu = dirNode({
  id: 5,
  name: '线索管理',
  router: '/clue',
  icon: 'Aim',
  orderNum: 2,
  children: [
    routePage(CLUE, 1, 'list', '线索列表', {
      children: pageButtons(CLUE, 1, 'list', CLUE_LIST_BUTTONS)
    }),
    routePage(CLUE, 2, 'crawler-audit', '爬虫线索审核', {
      children: pageButtons(CLUE, 2, 'crawler-audit', CLUE_CRAWLER_AUDIT_BUTTONS)
    }),
    routePage(CLUE, 3, 'pending-assign', '线索分配', {
      children: pageButtons(CLUE, 3, 'pending-assign', CLUE_PENDING_ASSIGN_BUTTONS)
    }),
    routePage(CLUE, 4, 'sea-pool', '公海池', {
      children: pageButtons(CLUE, 4, 'sea-pool', CLUE_SEA_POOL_BUTTONS)
    })
  ]
})
