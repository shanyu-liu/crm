/**
 * 业务菜单种子：工作台、线索、商机、招投标、合同、客户 6 个目录及页面。
 * router / viewPath 与 src/router/modules 下对应路由逐条一致。
 * 补齐按钮后会超过 500 行的目录按模块拆文件（线索、商机目录分别在 menus.clue.ts、menus.opportunity.ts）。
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
import { clueMenu } from './menus.clue'
import { opportunityMenu } from './menus.opportunity'

const WORKBENCH: MenuModule = { dir: 1, base: '/workbench', perm: 'workbench' }
const BIDDING: MenuModule = { dir: 4, base: '/bidding', perm: 'bidding' }
const CONTRACT: MenuModule = { dir: 7, base: '/contract', perm: 'contract' }
const CUSTOMER: MenuModule = { dir: 3, base: '/customer', perm: 'customer' }

// 工作台路由只有 path:'' 的入口子页，页面节点直接落在目录路径上
const workbenchMenu = dirNode({
  id: 1,
  name: '工作台',
  router: '/workbench',
  icon: 'Monitor',
  orderNum: 1,
  time: LEGACY_SEED_TIME,
  children: [
    {
      ...routePage(WORKBENCH, 1, 'home', '我的工作台', {
        id: 11,
        icon: 'HomeFilled',
        viewPath: '/workbench/index.vue',
        time: LEGACY_SEED_TIME
      }),
      router: '/workbench'
    }
  ]
})

// 招投标列表：工具栏、行内与详情抽屉的按钮；各入口打开的招投标详情统一按这组权限判定。
// 详情子页签按页签整体授权（一个动作覆盖该页签的新增、编辑与作废申请）。只能在末尾追加
const BIDDING_LIST_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['快捷创建', 'quick-add'],
  ['新增招投标', 'add'],
  ['详情', 'detail'],
  ['提交审批', 'submit'],
  ['恢复', 'restore'],
  ['操作日志', 'audit-log'],
  ['编辑', 'edit'],
  ['项目作废', 'void'],
  ['成本测算', 'cost-estimate'],
  ['招标文件', 'document'],
  ['标书管理', 'bid-doc'],
  ['开标结果', 'result'],
  ['竞对管理', 'competitor'],
  ['开标复盘', 'review'],
  ['投标费用', 'fee']
]

// 招投标立项分配：detail 覆盖商机详情与「查看项目」入口，assign 覆盖指定立项人 / 改派。只能在末尾追加
const BIDDING_ASSIGN_OWNER_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['批量指定', 'batch-assign'],
  ['详情', 'detail'],
  ['指定立项人', 'assign'],
  ['操作日志', 'audit-log']
]

// 招投标待立项：add 覆盖创建招投标项目；继续编辑 / 查看项目打开的招投标详情按 bidding:list:* 判定。只能在末尾追加
const BIDDING_PENDING_INIT_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['详情', 'detail'],
  ['创建招投标项目', 'add'],
  ['操作日志', 'audit-log']
]

// 投标费用管理：行内「操作」下拉逐项授权，convert 覆盖转招标代理费 / 转项目成本 / 转履约保证金 / 经营费用报销。
// 招投标详情「投标费用」页签按 bidding:list:fee 整体授权，不看这组。只能在末尾追加
const BIDDING_FEE_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['字段配置', 'field-config'],
  ['申请费用', 'add'],
  ['详情', 'detail'],
  ['提交', 'submit'],
  ['作废', 'void'],
  ['修改', 'edit'],
  ['申请还款', 'repay'],
  ['费用转化', 'convert'],
  ['终止支付', 'terminate'],
  ['延期申请', 'extend'],
  ['超期反馈', 'overdue'],
  ['操作日志', 'audit-log']
]

// 企业资信库：企业基础信息、资质证照两个页签共用一组；download 覆盖批量下载与详情附件下载，
// edit 覆盖证照编辑与详情内就地编辑，borrow 为证照借阅申请。借阅审批沿用 413。只能在末尾追加
const BIDDING_CREDIT_BUTTONS: readonly ButtonSpec[] = [
  ['详情', 'detail'],
  ['下载', 'download'],
  ['导出 Excel', 'export'],
  ['新增', 'add'],
  ['编辑', 'edit'],
  ['借阅申请', 'borrow'],
  ['删除', 'delete'],
  ['操作日志', 'audit-log']
]

// 标书材料库：add 覆盖上传材料及本人撤回 / 重新提交，edit 覆盖详情内就地编辑，
// category 覆盖「分类配置」页签整体。材料审核、回收站沿用 411、412。只能在末尾追加
const BIDDING_MATERIAL_BUTTONS: readonly ButtonSpec[] = [
  ['上传材料', 'add'],
  ['下载', 'download'],
  ['详情', 'detail'],
  ['编辑', 'edit'],
  ['删除', 'delete'],
  ['分类配置', 'category'],
  ['操作日志', 'audit-log']
]

// 411/412/413 的 perms 被 biddingMaterial.ts 与 approval-center.probe 按字面量引用，不改名
const biddingMenu = dirNode({
  id: 4,
  name: '招投标管理',
  router: '/bidding',
  icon: 'Files',
  orderNum: 4,
  children: [
    routePage(BIDDING, 1, 'list', '招投标列表', {
      children: pageButtons(BIDDING, 1, 'list', BIDDING_LIST_BUTTONS)
    }),
    routePage(BIDDING, 2, 'assign-owner', '招投标立项分配', {
      children: pageButtons(BIDDING, 2, 'assign-owner', BIDDING_ASSIGN_OWNER_BUTTONS)
    }),
    routePage(BIDDING, 3, 'pending-init', '招投标待立项', {
      children: pageButtons(BIDDING, 3, 'pending-init', BIDDING_PENDING_INIT_BUTTONS)
    }),
    routePage(BIDDING, 4, 'credit', '企业资信库', {
      id: 42,
      icon: 'Collection',
      // 413 保留旧 id，排在新按钮之后；新按钮 id 按 BIDDING_CREDIT_BUTTONS 顺序编码
      children: [
        ...pageButtons(BIDDING, 4, 'credit', BIDDING_CREDIT_BUTTONS),
        buttonNode(null, 4, {
          id: 413,
          name: '借阅审批',
          perms: 'bidding:credit:borrow-approve',
          orderNum: BIDDING_CREDIT_BUTTONS.length + 1
        })
      ]
    }),
    routePage(BIDDING, 5, 'material', '标书材料库', {
      id: 41,
      icon: 'Folder',
      // 411/412 保留旧 id，排在新按钮之后；新按钮 id 按 BIDDING_MATERIAL_BUTTONS 顺序编码
      children: [
        ...pageButtons(BIDDING, 5, 'material', BIDDING_MATERIAL_BUTTONS),
        buttonNode(null, 5, {
          id: 411,
          name: '材料审核',
          perms: 'bidding:material:audit',
          orderNum: BIDDING_MATERIAL_BUTTONS.length + 1
        }),
        buttonNode(null, 5, {
          id: 412,
          name: '回收站',
          perms: 'bidding:material:recycle',
          orderNum: BIDDING_MATERIAL_BUTTONS.length + 2
        })
      ]
    }),
    routePage(BIDDING, 6, 'fee', '投标费用管理', {
      children: pageButtons(BIDDING, 6, 'fee', BIDDING_FEE_BUTTONS)
    })
  ]
})

// 收入合同管理：工具栏、行内与合同详情抽屉的按钮；各入口打开的合同详情统一按这组权限判定。
// import 为批量起拟，submit 为提交审批，void 为合同作废审批，process-void 为未提交/已驳回的流程作废。只能在末尾追加
const CONTRACT_LIST_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量起拟', 'import'],
  ['字段配置', 'field-config'],
  ['新增合同', 'add'],
  ['详情', 'detail'],
  ['编辑', 'edit'],
  ['提交审批', 'submit'],
  ['流程作废', 'process-void'],
  ['合同作废', 'void'],
  ['合同终止', 'terminate'],
  ['发起续签', 'renew'],
  ['发起顺延', 'extend'],
  ['操作日志', 'audit-log']
]

// 无合同报备审批：add 覆盖发起申请；审批处理走工作台审批中心，按审批人判定。只能在末尾追加
const CONTRACT_BLANK_DRAFT_BUTTONS: readonly ButtonSpec[] = [
  ['字段配置', 'field-config'],
  ['发起无合同报备审批', 'add'],
  ['详情', 'detail'],
  ['操作日志', 'audit-log']
]

// 档案归档：detail 覆盖详情与查看附件，batch-archive 覆盖批量识别与确认归档。
// 归档不走审批：原 void / restore 两个位置原地改为「重新归档」「删除」，保持按钮 id 不漂移。只能在末尾追加
const CONTRACT_ARCHIVE_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量归档', 'batch-archive'],
  ['字段配置', 'field-config'],
  ['发起归档', 'add'],
  ['详情', 'detail'],
  ['重新归档', 're-archive'],
  ['删除', 'delete'],
  ['操作日志', 'audit-log']
]

const contractMenu = dirNode({
  id: 7,
  name: '合同管理',
  router: '/contract',
  icon: 'Document',
  orderNum: 5,
  children: [
    routePage(CONTRACT, 1, 'list', '收入合同管理', {
      children: pageButtons(CONTRACT, 1, 'list', CONTRACT_LIST_BUTTONS)
    }),
    routePage(CONTRACT, 2, 'blank-draft-approval', '无合同报备审批', {
      children: pageButtons(CONTRACT, 2, 'blank-draft-approval', CONTRACT_BLANK_DRAFT_BUTTONS)
    }),
    routePage(CONTRACT, 3, 'archive', '档案归档', {
      children: pageButtons(CONTRACT, 3, 'archive', CONTRACT_ARCHIVE_BUTTONS)
    }),
    routePage(CONTRACT, 4, 'panorama', '合同全景', { viewPath: '/contract-panorama/index.vue' })
  ]
})

// 客户档案：工具栏、行内与客户详情抽屉的按钮；各入口（客户全景、工作台、上下级客户）打开的客户详情统一按这组权限判定。
// import 为批量导入；关键人、经营单元页签的新增 / 变更（编辑）/ 删除各自授权，经营单元「新增下级」归 business-unit-add，
// 关键人列表导出沿用 export。只能在末尾追加
const CUSTOMER_ARCHIVE_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['字段配置', 'field-config'],
  ['新增客户', 'add'],
  ['详情', 'detail'],
  ['编辑', 'edit'],
  ['删除', 'delete'],
  ['操作日志', 'audit-log'],
  ['新增关键人', 'key-person-add'],
  ['变更关键人', 'key-person-edit'],
  ['删除关键人', 'key-person-delete'],
  ['新增经营单元', 'business-unit-add'],
  ['编辑经营单元', 'business-unit-edit'],
  ['删除经营单元', 'business-unit-delete']
]

// 拜访记录：拜访记录页与客户详情「拜访记录」页签共用一组；edit 覆盖详情编辑、可见范围切换与待办新增 / 编辑 / 废弃
// （仍只限申请人本人）。待办反馈由待办负责人填写，不设按钮。只能在末尾追加
const CUSTOMER_VISIT_BUTTONS: readonly ButtonSpec[] = [
  ['导出 Excel', 'export'],
  ['批量导入', 'import'],
  ['字段配置', 'field-config'],
  ['新增拜访', 'add'],
  ['详情', 'detail'],
  ['编辑', 'edit'],
  ['删除', 'delete'],
  ['操作日志', 'audit-log']
]

// 客户全景无独立操作：节点上的「详情」打开的是客户详情，按 customer:archive:detail 判定（与合同全景一致），不建按钮节点
const customerMenu = dirNode({
  id: 3,
  name: '客户管理',
  router: '/customer',
  icon: 'User',
  orderNum: 6,
  time: { createTime: '2024-01-01 10:00:00', updateTime: '2026-11-10 09:00:00' },
  children: [
    routePage(CUSTOMER, 1, 'archive', '客户档案', {
      id: 31,
      icon: 'User',
      time: LEGACY_SEED_TIME,
      children: pageButtons(CUSTOMER, 1, 'archive', CUSTOMER_ARCHIVE_BUTTONS)
    }),
    routePage(CUSTOMER, 2, 'visit', '拜访记录', {
      id: 32,
      icon: 'Notebook',
      viewPath: '/visit/index.vue',
      time: LEGACY_SEED_TIME,
      children: pageButtons(CUSTOMER, 2, 'visit', CUSTOMER_VISIT_BUTTONS)
    }),
    routePage(CUSTOMER, 3, 'panorama', '客户全景', {
      id: 33,
      icon: 'DataAnalysis',
      viewPath: '/customer-panorama/index.vue',
      time: LEGACY_SEED_TIME
    })
  ]
})

/** 业务目录，顺序与 routeModules 一致 */
export const businessMenus: MockMenuNode[] = [
  workbenchMenu,
  clueMenu,
  opportunityMenu,
  biddingMenu,
  contractMenu,
  customerMenu
]
