/**
 * 接口权限映射与守卫：写接口按登录人档案角色的权限标识拦截，超级管理员放行。
 * 只登记写接口与本页专属接口；用户、部门、字典等被多页当作选项来源的读接口不拦。
 * 守卫只在 request 层（页面发起的请求）执行，探针与单测直接调 matchMock，不经过守卫。
 *
 * 依赖方向：本模块只被 mock/index.ts 引用；其他 mock 模块不得 import 本模块。
 */
import { matchDynamic, registerMockPermGuard } from '@/utils/http/mockRegistry'
import { isSuperAdminPerson, personHasPerm } from './access'
import { sessionPersonId } from './session'

const NO_PERM_MESSAGE = '无操作权限，请联系管理员'

// 组织、权限、系统配置均按按钮 perms 控制；
// 角色编辑 / 启停、菜单增删改按各自按钮拦（perm:role:edit、perm:menu:*）；
// 真正的授权接口（角色分配菜单 setMenus、字段权限 setFieldPerms）仍按 perm:role:assign
// B17 数据字典侧：字典项 / 枚举映射 / 位置配置弹窗被数据字典页与下级隐藏页「页面字段编排」复用，
// 两页同名按钮都认；字典定义编辑另由编排页属性面板（usePropertySave）调用，归编排页 edit
const DICT_DEFINITION_EDIT = ['system:dictionary:edit', 'system:dict-field-layout:edit']
const DICT_ITEM = ['system:dictionary:item', 'system:dict-field-layout:item']
const DICT_MAPPING = ['system:dictionary:mapping', 'system:dict-field-layout:mapping']
// 位置绑定：两页「字段位置配置」弹窗认 placement；编排页画布增删、属性保存、列表列保存另走 edit
const PLACEMENT_DIALOG = ['system:dictionary:placement', 'system:dict-field-layout:placement']
const PLACEMENT_WRITE = [...PLACEMENT_DIALOG, 'system:dict-field-layout:edit']

/** 接口（`METHOD 路径模式`）→ 所需权限标识，满足任一即可 */
const API_PERMS: Record<string, string[]> = {
  // 组织管理：部门（仅部门管理页调用；新增子部门归 add，启停归 edit）
  'POST /admin/sys/department/add': ['org:department:add'],
  'PUT /admin/sys/department/update': ['org:department:edit'],
  'PUT /admin/sys/department/update-status': ['org:department:edit'],
  'DELETE /admin/sys/department/delete/:id': ['org:department:delete'],
  // 组织管理：用户
  'POST /admin/sys/user/add': ['org:user:add'],
  'PUT /admin/sys/user/update': ['org:user:edit'],
  'PUT /admin/sys/user/update-status': ['org:user:edit'],
  'POST /admin/sys/user/move': ['org:user:edit'],
  'POST /admin/sys/user/batch-delete': ['org:user:delete'],
  'DELETE /admin/sys/user/delete/:id': ['org:user:delete'],
  // 组织管理：岗位（仅岗位管理页调用）
  'POST /admin/sys/position/add': ['org:position:add'],
  'PUT /admin/sys/position/update': ['org:position:edit'],
  'DELETE /admin/sys/position/delete/:id': ['org:position:delete'],
  // 权限管理：角色（仅角色管理页调用；表单里改状态走 update，启停归 edit）
  'POST /admin/sys/role/add': ['perm:role:add'],
  'PUT /admin/sys/role/update': ['perm:role:edit'],
  'PUT /admin/sys/role/update-status': ['perm:role:edit'],
  'POST /admin/sys/role/setMenus': ['perm:role:assign'],
  'POST /admin/sys/role/batch-delete': ['perm:role:delete'],
  'DELETE /admin/sys/role/delete/:id': ['perm:role:delete'],
  // 权限管理：菜单（仅菜单管理页调用；新增子菜单归 add，显示开关归 edit）
  'POST /admin/sys/menu/add': ['perm:menu:add'],
  'PUT /admin/sys/menu/update': ['perm:menu:edit'],
  'PUT /admin/sys/menu/update-status': ['perm:menu:edit'],
  'DELETE /admin/sys/menu/delete/:id': ['perm:menu:delete'],
  // B17 系统配置：数据字典，由「暂按 view 控制」收紧为按具体按钮。读接口被多页当选项来源，不登记。
  // 新增定义只在字典页（CategoryFormDialog）；删除定义只在位置配置弹窗的未编排区，编排页按钮清单无 delete；
  // update-status 目前无页面调用，按字典页 edit 登记
  'POST /admin/sys/dict/definition/add': ['system:dictionary:add'],
  'PUT /admin/sys/dict/definition/update': DICT_DEFINITION_EDIT,
  'PUT /admin/sys/dict/definition/update-status': ['system:dictionary:edit'],
  'DELETE /admin/sys/dict/definition/delete/:id': ['system:dictionary:delete'],
  'POST /admin/sys/dict/item/add': DICT_ITEM,
  'PUT /admin/sys/dict/item/update': DICT_ITEM,
  'PUT /admin/sys/dict/item/update-status': DICT_ITEM,
  'DELETE /admin/sys/dict/item/delete/:id': DICT_ITEM,
  'POST /admin/sys/dict/mapping/add': DICT_MAPPING,
  'PUT /admin/sys/dict/mapping/update': DICT_MAPPING,
  'DELETE /admin/sys/dict/mapping/delete/:id': DICT_MAPPING,
  // 联动规则抽屉只在编排页（LinkageRuleDrawer 仅 field-layout 引用），规则内启停走 update
  'POST /admin/sys/dict/linkage/add': ['system:dict-field-layout:linkage'],
  'PUT /admin/sys/dict/linkage/update': ['system:dict-field-layout:linkage'],
  'DELETE /admin/sys/dict/linkage/delete/:id': ['system:dict-field-layout:linkage'],
  // B17 系统配置：字段编排。增改删由位置配置弹窗（两页）与编排页画布 / 属性 / 列设计共用；
  // 启停只在弹窗；排序只在编排页画布与列设计
  'POST /admin/sys/dict/placement/add': PLACEMENT_WRITE,
  'PUT /admin/sys/dict/placement/update': PLACEMENT_WRITE,
  'PUT /admin/sys/dict/placement/update-status': PLACEMENT_DIALOG,
  'DELETE /admin/sys/dict/placement/delete/:id': PLACEMENT_WRITE,
  'PUT /admin/sys/dict/placement/sort': ['system:dict-field-layout:edit'],
  // B16 系统配置：爬虫配置。新增接口由新增弹窗与批量导入共用；update 只由详情抽屉内编辑调用；
  // 查看密码为本页专属读接口，按 view-password 单独控制
  'POST /admin/crm/crawler-platform/add': ['system:crawler:add', 'system:crawler:import'],
  'PUT /admin/crm/crawler-platform/update': ['system:crawler:edit'],
  'PUT /admin/crm/crawler-platform/update-status': ['system:crawler:enable'],
  'DELETE /admin/crm/crawler-platform/delete/:id': ['system:crawler:delete'],
  'GET /admin/crm/crawler-platform/password/:id': ['system:crawler:view-password'],
  // B16 系统配置：区域与市场人员映射。新增、编辑、批量导入共用 save
  'POST /admin/crm/region-market-manager/save': [
    'system:region-market-manager:add',
    'system:region-market-manager:edit',
    'system:region-market-manager:import'
  ],
  'DELETE /admin/crm/region-market-manager/delete/:id': ['system:region-market-manager:delete'],
  // B16 系统配置：线索分配规则。卡片内新增、编辑、删除、启停、导入都整体保存同一份配置；
  // 守卫看不到请求体，真实后端必须按配置差异分别校验对应按钮权限
  'PUT /admin/crm/clue/assign-rule/config': [
    'system:assign-rule:add',
    'system:assign-rule:edit',
    'system:assign-rule:delete',
    'system:assign-rule:enable',
    'system:assign-rule:import'
  ],
  // B16 系统配置：合同主体、投标单位主体。新增接口由新增弹窗与批量导入共用
  'POST /admin/crm/contract-subject/add': [
    'system:contract-subject:add',
    'system:contract-subject:import'
  ],
  'PUT /admin/crm/contract-subject/update': ['system:contract-subject:edit'],
  'PUT /admin/crm/contract-subject/update-status': ['system:contract-subject:enable'],
  'DELETE /admin/crm/contract-subject/delete/:id': ['system:contract-subject:delete'],
  'POST /admin/crm/bidding-unit-subject/add': [
    'system:bidding-unit-subject:add',
    'system:bidding-unit-subject:import'
  ],
  'PUT /admin/crm/bidding-unit-subject/update': ['system:bidding-unit-subject:edit'],
  'PUT /admin/crm/bidding-unit-subject/update-status': ['system:bidding-unit-subject:enable'],
  'DELETE /admin/crm/bidding-unit-subject/delete/:id': ['system:bidding-unit-subject:delete'],
  // B17 系统配置：6 个单例规则页的保存各按本页 edit（证照规则为行内自动保存，同走 edit）
  'PUT /admin/crm/bidding/renewal-window-rule': ['system:renewal-window-rule:edit'],
  'PUT /admin/crm/stale-lead-release-rule': ['system:stale-lead-release-rule:edit'],
  'PUT /admin/crm/bidding/open-remind-rule': ['system:bidding-open-remind-rule:edit'],
  'PUT /admin/crm/credit/license-expiry-rule': ['system:license-expiry-rule:edit'],
  'PUT /admin/crm/contract/expiry-clue-rule': ['system:expiry-clue-rule:edit'],
  'PUT /admin/crm/bidding/loss-clue-rule': ['system:bidding-loss-clue-rule:edit'],
  // B17 字段转换配置启停：ConversionConfigSwitch 只被合同到期、未中标两个规则页引用，兼认两页 edit
  'PUT /admin/crm/entity-conversion/status/:id': [
    'system:expiry-clue-rule:edit',
    'system:bidding-loss-clue-rule:edit'
  ],
  // B17 线索 / 商机查看范围、立项分配接收人：新增、编辑、批量导入共用 save；
  // 守卫看不到请求体，真实后端必须按有无 id 区分 add / edit，导入来源另认 import
  'POST /admin/crm/clue-view-scope/save': [
    'system:clue-view-scope:add',
    'system:clue-view-scope:edit',
    'system:clue-view-scope:import'
  ],
  'DELETE /admin/crm/clue-view-scope/delete/:id': ['system:clue-view-scope:delete'],
  'POST /admin/crm/clue-view-scope/default/save': ['system:clue-view-scope:set-default'],
  'POST /admin/crm/opportunity-view-scope/save': [
    'system:opportunity-view-scope:add',
    'system:opportunity-view-scope:edit',
    'system:opportunity-view-scope:import'
  ],
  'DELETE /admin/crm/opportunity-view-scope/delete/:id': ['system:opportunity-view-scope:delete'],
  'POST /admin/crm/opportunity-view-scope/default/save': [
    'system:opportunity-view-scope:set-default'
  ],
  'POST /admin/crm/bidding-assign-receiver/save': [
    'system:bidding-assign-receiver:add',
    'system:bidding-assign-receiver:edit',
    'system:bidding-assign-receiver:import'
  ],
  'DELETE /admin/crm/bidding-assign-receiver/delete/:id': ['system:bidding-assign-receiver:delete'],
  'POST /admin/crm/bidding-assign-receiver/default/save': [
    'system:bidding-assign-receiver:set-default'
  ],
  // 线索列表：手工录入与批量导入共用新增接口；爬虫回传 crawler/ingest 无页面入口，不登记
  'POST /admin/crm/clue/add': ['clue:list:add', 'clue:list:import'],
  'PUT /admin/crm/clue/update/:id': ['clue:list:edit'],
  'POST /admin/crm/clue/follow/add': ['clue:list:follow'],
  'POST /admin/crm/clue/convert/:id': ['clue:list:convert'],
  'POST /admin/crm/clue/void/:id': ['clue:list:void'],
  'POST /admin/crm/clue/restore/:id': ['clue:list:restore'],
  // 爬虫线索审核：单条标记有效 / 无效 / 重新标记有效共用 audit，批量审核独立
  'POST /admin/crm/clue-crawler/mark-valid/:id': ['clue:crawler-audit:audit'],
  'POST /admin/crm/clue-crawler/mark-invalid/:id': ['clue:crawler-audit:audit'],
  'POST /admin/crm/clue-crawler/remark-valid/:id': ['clue:crawler-audit:audit'],
  'POST /admin/crm/clue-crawler/batch-audit': ['clue:crawler-audit:batch-audit'],
  // 线索分配与公海认领
  'POST /admin/crm/clue/assign': ['clue:pending-assign:assign'],
  'POST /admin/crm/clue/batch-assign': ['clue:pending-assign:batch-assign'],
  'POST /admin/crm/clue-sea/claim/:id': ['clue:sea-pool:claim'],
  // 商机列表：新增与导入共用新增 / 重复审批接口；作废入口走状态调整接口（预选作废）
  'POST /admin/crm/opportunity/add': ['opportunity:list:add', 'opportunity:list:import'],
  'POST /admin/crm/opportunity/duplicate-approval': [
    'opportunity:list:add',
    'opportunity:list:import'
  ],
  'PUT /admin/crm/opportunity/update': ['opportunity:list:edit'],
  'POST /admin/crm/opportunity/follow/add': ['opportunity:list:follow'],
  'POST /admin/crm/opportunity/adjust-stage/:id': [
    'opportunity:list:adjust-stage',
    'opportunity:list:void'
  ],
  'POST /admin/crm/opportunity/convert-to-bidding/:id': ['opportunity:list:submit'],
  'POST /admin/crm/opportunity/restore/:id': ['opportunity:list:restore'],
  // 商机分配与公海认领
  'POST /admin/crm/opportunity-assign/manual': ['opportunity:pending-assign:assign'],
  'POST /admin/crm/opportunity-assign/batch': ['opportunity:pending-assign:batch-assign'],
  'POST /admin/crm/opportunity-sea/claim/:id': ['opportunity:sea-pool:claim'],
  // 招投标列表与详情：各入口打开的详情统一按 bidding:list:* 判定。
  // 新增与快捷创建共用新增接口；待立项页「创建招投标项目」也走它立项，按 bidding:pending-init:add 放行。
  // 守卫看不到请求体，区分不了 submitMode：真实后端必须对 submitMode=quick 单独校验 bidding:list:quick-add
  'POST /admin/crm/bidding/add': [
    'bidding:list:add',
    'bidding:list:quick-add',
    'bidding:pending-init:add'
  ],
  'PUT /admin/crm/bidding/update': ['bidding:list:edit'],
  'POST /admin/crm/bidding/init-approval/submit/:id': ['bidding:list:submit'],
  'POST /admin/crm/bidding/restore/:id': ['bidding:list:restore'],
  'POST /admin/crm/bidding/cost-estimation/:id': ['bidding:list:cost-estimate'],
  'POST /admin/crm/bidding/document/upload': ['bidding:list:document'],
  'POST /admin/crm/bidding/result/register/:id': ['bidding:list:result'],
  'POST /admin/crm/bidding/competitor/add': ['bidding:list:competitor'],
  // 质疑登记与复盘；质疑回复、改进完成由工作台待办处理人执行，不在这里拦
  'POST /admin/crm/bidding/challenge/add': ['bidding:list:review'],
  'POST /admin/crm/bidding/review/add': ['bidding:list:review'],
  'PUT /admin/crm/bidding/review/update': ['bidding:list:review'],
  // 标书制作；撤回与重新提交在标书审核页由申请人执行，不在这里拦
  'POST /admin/crm/bidding/doc/making/add': ['bidding:list:bid-doc'],
  'PUT /admin/crm/bidding/doc/making/update': ['bidding:list:bid-doc'],
  'POST /admin/crm/bidding/doc/making/submit-review': ['bidding:list:bid-doc'],
  // 招投标立项分配：指定立项人 / 改派、批量指定
  'POST /admin/crm/opportunity/bidding-assign/assign': ['bidding:assign-owner:assign'],
  'POST /admin/crm/opportunity/bidding-assign/batch-assign': ['bidding:assign-owner:batch-assign'],
  // 投标费用写接口：投标费用页按 bidding:fee:* 逐项授权，招投标详情「投标费用」页签按 bidding:list:fee 整体授权，两处都调，按任一来源放行
  'POST /admin/crm/bidding/fee/add': ['bidding:fee:add', 'bidding:list:fee'],
  // 修改与行内提交共用更新接口（提交为 updateFee({ id, submit: true })）；守卫看不到请求体，
  // 真实后端必须对 submit=true 单独校验 bidding:fee:submit
  'PUT /admin/crm/bidding/fee/update': [
    'bidding:fee:edit',
    'bidding:fee:submit',
    'bidding:list:fee'
  ],
  'POST /admin/crm/bidding/fee/extension/add': ['bidding:fee:extend', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/repay/add': ['bidding:fee:repay', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/overdue/add': ['bidding:fee:overdue', 'bidding:list:fee'],
  // 费用转化：转招标代理费 / 转履约保证金 / 经营费用报销 / 转项目成本（含草稿）统一按 convert 授权
  'POST /admin/crm/bidding/fee/convert/fee': ['bidding:fee:convert', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/convert/reimburse': ['bidding:fee:convert', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/convert/reimburse/draft': [
    'bidding:fee:convert',
    'bidding:list:fee'
  ],
  'POST /admin/crm/bidding/fee/transfer/add': ['bidding:fee:convert', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/transfer/draft': ['bidding:fee:convert', 'bidding:list:fee'],
  'POST /admin/crm/bidding/fee/convert/terminate': ['bidding:fee:terminate', 'bidding:list:fee'],
  // 子记录作废申请：详情各页签与投标费用页共用，请求体区分对象类型，按任一来源放行。
  // 真实后端必须按 targetType 校验对应页签权限（fee 另认 bidding:fee:void），这里只做粗粒度拦截。
  // 必须登记在项目作废 void/:id 之前：规则按登记顺序匹配，动态段 :id 会抢先命中 void/apply。
  // void/approve 页面不调用（审批走审批中心适配层），会落到 void/:id 规则上
  'POST /admin/crm/bidding/void/apply': [
    'bidding:list:document',
    'bidding:list:bid-doc',
    'bidding:list:result',
    'bidding:list:competitor',
    'bidding:list:review',
    'bidding:list:fee',
    'bidding:fee:void'
  ],
  'POST /admin/crm/bidding/void/:id': ['bidding:list:void'],
  // 企业资信：基本信息与证照共用 add / edit / delete；借阅申请只从证照页签发起（BorrowApplyDialog 仅 LicenseTab 引用）
  'POST /admin/crm/credit/basic/add': ['bidding:credit:add'],
  'PUT /admin/crm/credit/basic/update': ['bidding:credit:edit'],
  'DELETE /admin/crm/credit/basic/delete/:id': ['bidding:credit:delete'],
  'POST /admin/crm/credit/license/add': ['bidding:credit:add'],
  'PUT /admin/crm/credit/license/update': ['bidding:credit:edit'],
  'DELETE /admin/crm/credit/license/delete/:id': ['bidding:credit:delete'],
  'POST /admin/crm/bidding/material/borrow/apply': ['bidding:credit:borrow'],
  // 投标材料库：撤回、重新提交与上传同口径（add）；审核、回收站、借阅审批由 mock/biddingMaterial.ts 按 411-413 自行判定，不在这里登记
  'POST /admin/crm/bidding/material/upload': ['bidding:material:add'],
  'POST /admin/crm/bidding/material/withdraw/:id': ['bidding:material:add'],
  'POST /admin/crm/bidding/material/resubmit/:id': ['bidding:material:add'],
  'PUT /admin/crm/bidding/material/update/:id': ['bidding:material:edit'],
  'DELETE /admin/crm/bidding/material/delete/:id': ['bidding:material:delete'],
  'POST /admin/crm/bidding/material/category/add': ['bidding:material:category'],
  'PUT /admin/crm/bidding/material/category/update': ['bidding:material:category'],
  'DELETE /admin/crm/bidding/material/category/delete/:id': ['bidding:material:category'],
  // 客户档案：新增接口由新增弹窗（CustomerInfoEdit）与批量导入（archive/importConfig）共用，按任一来源放行；
  // update 只被客户详情编辑调用。set-parent 无页面入口，不登记。
  // 关键人、经营单元的新增 / 变更（编辑）/ 删除各认对应按钮：写接口只有客户详情页签一处入口（KeyPersonTab；
  // BusinessUnitTab 与其打开的 BusinessUnitFormDialog，新增下级同走 add），无其他调用方共用，不兼认。
  // mock 守卫看不到调用来源，这里只做粗粒度拦截；真实后端必须对 add 单独校验：批量导入认 import，其余认 add
  'POST /admin/crm/customer/add': ['customer:archive:add', 'customer:archive:import'],
  'PUT /admin/crm/customer/update': ['customer:archive:edit'],
  'DELETE /admin/crm/customer/delete/:id': ['customer:archive:delete'],
  'POST /admin/crm/customer/key-person/add': ['customer:archive:key-person-add'],
  'PUT /admin/crm/customer/key-person/update': ['customer:archive:key-person-edit'],
  'DELETE /admin/crm/customer/key-person/delete/:id': ['customer:archive:key-person-delete'],
  'POST /admin/crm/customer/business-unit/add': ['customer:archive:business-unit-add'],
  'PUT /admin/crm/customer/business-unit/update': ['customer:archive:business-unit-edit'],
  'DELETE /admin/crm/customer/business-unit/delete/:id': ['customer:archive:business-unit-delete'],
  // 拜访记录：拜访记录页与客户详情「拜访记录」页签共用 customer:visit:*。新增接口由新增弹窗（VisitInfoEdit，
  // 两处入口共用）与批量导入（visit/importConfig）共用；可见范围由详情编辑与详情抽屉切换两处调用，同属 edit；
  // 待办新增 / 编辑 / 废弃只在拜访详情（非工作台入口）由申请人操作，同属 edit。待办反馈由负责人在详情或工作台填写，不登记。
  // 真实后端必须单独校验：add 区分导入认 import；update / visibility / todo 写接口另须校验申请人本人（canEdit）
  'POST /admin/crm/visit/add': ['customer:visit:add', 'customer:visit:import'],
  'PUT /admin/crm/visit/update': ['customer:visit:edit'],
  'PUT /admin/crm/visit/visibility': ['customer:visit:edit'],
  'DELETE /admin/crm/visit/delete/:id': ['customer:visit:delete'],
  'POST /admin/crm/visit/todo/add': ['customer:visit:edit'],
  'PUT /admin/crm/visit/todo/update': ['customer:visit:edit'],
  'POST /admin/crm/visit/todo/discard': ['customer:visit:edit'],
  // 收入合同：起拟后再存与提交审批由新增、续签弹窗共用（ContractCreateDialog / RenewDialog），
  // update 另被详情编辑（ContractInfoEdit）调用，add 另被批量起拟（draft/importConfig）调用，故兼认这些入口。
  // mock 守卫看不到调用来源，这里只做粗粒度拦截；真实后端必须对 update / submit-approval 单独校验：
  // 仅本人刚起拟的草稿或续签新建的合同认 add / renew，其余一律按 contract:list:edit / submit 判定
  'POST /admin/crm/contract/add': [
    'contract:list:add',
    'contract:list:import',
    'contract:list:renew'
  ],
  'PUT /admin/crm/contract/update': [
    'contract:list:add',
    'contract:list:renew',
    'contract:list:edit'
  ],
  'POST /admin/crm/contract/submit-approval/:id': [
    'contract:list:submit',
    'contract:list:add',
    'contract:list:renew'
  ],
  'POST /admin/crm/contract/import/resolve-refs': ['contract:list:import'],
  'POST /admin/crm/contract/apply-change/:id': ['contract:list:edit'],
  'POST /admin/crm/contract/process-void/:id': ['contract:list:process-void'],
  'POST /admin/crm/contract/apply-void/:id': ['contract:list:void'],
  'POST /admin/crm/contract/apply-terminate/:id': ['contract:list:terminate'],
  'POST /admin/crm/contract/renewal/extend': ['contract:list:extend'],
  // 无合同报备审批：处理（handle/:id）由审批人在工作台审批中心办理，按审批人判定，不在这里登记
  'POST /admin/crm/contract/blank-draft-approval/apply': ['contract:blank-draft-approval:add'],
  // 档案归档：批量识别与批量确认同属「批量归档」
  'POST /admin/crm/contract/archive/apply': ['contract:archive:add'],
  'POST /admin/crm/contract/archive/re-archive/:id': ['contract:archive:re-archive'],
  'POST /admin/crm/contract/archive/delete/:id': ['contract:archive:delete'],
  'POST /admin/crm/contract/archive/batch-recognize': ['contract:archive:batch-archive'],
  'POST /admin/crm/contract/archive/batch-confirm': ['contract:archive:batch-archive'],
  // 阶段4 字段权限：配置字段权限与分配菜单权限同属授权，与 setMenus 同一口径
  'POST /admin/sys/role/setFieldPerms': ['perm:role:assign']
}

interface ApiPermRule {
  method: string
  pattern: string
  perms: string[]
}

// 模块求值时一次性拆成规则表，守卫里不再重复解析键
// 键写错（缺方法或路径、权限为空）时在模块求值时就报错，不留到请求时静默漏拦或误拦
const RULES: ApiPermRule[] = Object.entries(API_PERMS).map(([key, perms]) => {
  const [method, pattern] = key.split(' ')
  if (!method || !pattern || perms.length === 0) throw new Error(`接口权限映射格式错误：${key}`)
  return { method, pattern, perms }
})

/** 按请求方法与路径（去掉查询串）找对应的权限规则 */
function findRule(method: string, url: string): ApiPermRule | undefined {
  const path = url.split('?')[0]
  return RULES.find(
    (r) =>
      r.method === method &&
      (r.pattern === path || (r.pattern.includes(':') && matchDynamic(path, r.pattern)))
  )
}

// 未登记的接口不拦；登记的接口未登录时 sessionPersonId 抛「当前未登录」，
// 已登录但无任一所需权限时抛「无操作权限」。超管在守卫里显式放行
registerMockPermGuard((method, url) => {
  const rule = findRule(method, url)
  if (!rule) return
  const personId = sessionPersonId()
  // 超管显式放行，不依赖映射表里的权限标识
  if (isSuperAdminPerson(personId)) return
  if (rule.perms.some((perm) => personHasPerm(personId, perm))) return
  throw new Error(NO_PERM_MESSAGE)
})
