// @ts-nocheck
/**
 * 字段位置目录 + 位置解析 helper
 * 从 dictionary.ts / dictionaryPlacement.ts 抽出，打破两者的循环依赖：
 * 二者均从本文件 import，本文件不 import 任何 mock 模块。
 */

import zhMessages from '../../locales/langs/zh.json'
import { routeModules } from '../../router/modules'

function menuLabel(menuPath, pagePath) {
  const menu = routeModules.find(({ path }) => path === menuPath)
  const page = pagePath === undefined ? menu : menu?.children?.find(({ path }) => path === pagePath)
  const title = page?.meta.title
  if (!title || page.meta.isHide)
    throw new Error(`找不到字段位置对应的菜单：${menuPath}/${pagePath ?? ''}`)
  if (!title.startsWith('menus.')) return title
  return title.split('.').reduce((messages, key) => messages[key], zhMessages)
}

// ==================== 位置目录：菜单 → 子页面 → 子模块 ====================
// 菜单页面取路由标题；详情、抽屉和子模块保留自己的业务位置名称。
export const PLACEMENT_CATALOG = [
  {
    value: 'customer',
    label: menuLabel('/customer'),
    children: [
      {
        value: 'customer_list',
        label: menuLabel('/customer', 'archive'),
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'customer_detail',
        label: '客户详情',
        children: [
          { value: 'basic_info', label: '基本信息' },
          // 非国企补充信息：所属类别≠国企 时才出现的区块，与 basic_info 分离编排——
          // 区块整体显隐由页面按类别判断，区块内子字段显隐走引擎联动规则
          { value: 'non_soe_info', label: '非国企补充信息' },
          { value: 'demand_info', label: '客户需求信息' },
          { value: 'key_person', label: '关键人信息' },
          // nodeKind='list'：列表类位置，画布切换为「列表列编排器」；不填默认 'form'（表单位置）
          { value: 'rel_opportunity', label: '关联商机列表', nodeKind: 'list' },
          { value: 'rel_clue', label: '关联线索列表', nodeKind: 'list' },
          { value: 'rel_visit', label: '拜访记录列表', nodeKind: 'list' },
          { value: 'rel_contract', label: '关联合同列表', nodeKind: 'list' },
          { value: 'rel_bidding', label: '关联招投标列表', nodeKind: 'list' },
          { value: 'rel_keyperson', label: '关键人列表', nodeKind: 'list' },
          // 上下级客户列表：向上的挂靠链路（直接上级 → 更高层）与直接下级合并为一张表，
          // 行内「关系」列区分方向，故两个方向共用一套列编排
          { value: 'rel_hierarchy', label: '上下级客户列表', nodeKind: 'list' },
          { value: 'delivery_project_column', label: '关键人交付项目列', nodeKind: 'list' },
          { value: 'visit_todo_column', label: '拜访待办清单列', nodeKind: 'list' },
          // 甲方经营单元：客户下级分公司/部门，与「上下级客户」Tab 各管一层（后者是独立法人子公司）
          { value: 'business_unit_form', label: '经营单元基本信息' },
          { value: 'rel_business_unit', label: '经营单元列表', nodeKind: 'list' },
          { value: 'unit_contract_column', label: '经营单元合同明细列', nodeKind: 'list' },
          { value: 'unit_delivery_column', label: '经营单元交付项目列', nodeKind: 'list' }
        ]
      },
      {
        value: 'visit_record',
        label: menuLabel('/customer', 'visit'),
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'visit_basic', label: '拜访基本信息' },
          { value: 'todo_column', label: '待办清单列', nodeKind: 'list' },
          { value: 'todo_feedback', label: '待办反馈填写' }
        ]
      },
      {
        value: 'customer_panorama',
        label: menuLabel('/customer', 'panorama'),
        children: [{ value: 'panorama_overview', label: '全景概览' }]
      }
    ]
  },
  {
    value: 'clue',
    label: menuLabel('/clue'),
    children: [
      {
        value: 'clue_list',
        label: menuLabel('/clue', 'list'),
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'clue_basic', label: '线索录入' },
          // clue_detail：详情态独立位置，与录入态 clue_basic 分离编排（同 credit_basic / credit_basic_detail 模式）
          { value: 'clue_detail', label: '线索详情' },
          { value: 'clue_follow', label: '线索跟进' },
          // 作废抽屉（ClueVoidDrawer）：作废线索时填的原因表单，与录入/详情分离编排
          { value: 'clue_void', label: '作废' }
        ]
      },
      {
        value: 'clue_pending',
        label: menuLabel('/clue', 'pending-assign'),
        children: [
          // 该页仅一张列表，详情走统一的线索详情抽屉（clue_detail），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'clue_sea',
        label: menuLabel('/clue', 'sea-pool'),
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'clue_crawler_audit',
        label: menuLabel('/clue', 'crawler-audit'),
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      }
    ]
  },
  {
    value: 'opportunity',
    label: menuLabel('/opportunity'),
    children: [
      {
        value: 'opportunity_list',
        label: menuLabel('/opportunity', 'list'),
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'opportunity_detail',
        label: '商机详情',
        children: [
          // 跟进记录为动态时间轴；
          // 阶段调整为含条件必填的独立操作弹窗（引擎受限，与交付信息同类）——均无静态可编排字段，故不设 field 节点
          { value: 'basic_info', label: '基本信息' }
        ]
      },
      {
        value: 'opportunity_pending',
        label: menuLabel('/opportunity', 'pending-assign'),
        children: [
          // 详情复用商机详情（opportunity_detail/basic_info），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'opportunity_sea',
        label: menuLabel('/opportunity', 'sea-pool'),
        children: [
          // 公海详情复用商机详情基本信息（OpportunityBasicInfo→opportunity_detail/basic_info），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'bidding',
    label: menuLabel('/bidding'),
    children: [
      {
        value: 'bidding_list',
        label: menuLabel('/bidding', 'list'),
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'bidding_detail',
        label: '招投标详情',
        children: [
          { value: 'basic_info', label: '基本信息' },
          { value: 'cost_estimation_column', label: '成本测算列', nodeKind: 'list' },
          { value: 'bid_doc_making', label: '标书制作' },
          { value: 'result', label: '开标结果' },
          { value: 'review', label: '开标复盘' },
          { value: 'challenge', label: '开标质疑' },
          { value: 'attribution', label: '归属分配' },
          { value: 'competitor_column', label: '竞对信息列', nodeKind: 'list' },
          { value: 'challenge_column', label: '开标质疑列', nodeKind: 'list' },
          { value: 'improvement_column', label: '改进措施列', nodeKind: 'list' },
          { value: 'challenge_reply_column', label: '质疑回复列', nodeKind: 'list' },
          { value: 'improvement_done_column', label: '改进措施完成列', nodeKind: 'list' },
          { value: 'document_column', label: '招标文件列', nodeKind: 'list' },
          { value: 'bid_doc_section_column', label: '标书章节列', nodeKind: 'list' }
        ]
      },
      {
        value: 'bidding_credit',
        label: menuLabel('/bidding', 'credit'),
        children: [
          { value: 'credit_basic', label: '基本信息' },
          { value: 'credit_basic_detail', label: '投标主体详情字段' },
          { value: 'credit_license', label: '资质证照' },
          { value: 'credit_license_detail', label: '证照详情字段' },
          { value: 'basic_list_column', label: '投标主体列表列', nodeKind: 'list' },
          { value: 'license_list_column', label: '证照列表列', nodeKind: 'list' },
          { value: 'credit_basic_branch_column', label: '分支机构列', nodeKind: 'list' },
          { value: 'credit_basic_finance_column', label: '财务信息列', nodeKind: 'list' },
          { value: 'credit_basic_branch_form', label: '分支机构录入' },
          { value: 'credit_basic_finance_form', label: '财务信息录入' }
        ]
      },
      {
        // 标书审核不设独立菜单；工作台审批中心复用审核处理抽屉。
        value: 'bidding_doc_review',
        label: '标书审核',
        children: [
          { value: 'review_list_column', label: '审核列表列', nodeKind: 'list' },
          { value: 'review_handle', label: '审核处理' }
        ]
      },
      {
        // 招投标立项审批不设独立菜单，由工作台审批中心处理。
        value: 'bidding_init_approval',
        label: '招投标立项审批',
        children: [{ value: 'approval_list_column', label: '审批列表列', nodeKind: 'list' }]
      },
      {
        value: 'bidding_material',
        label: menuLabel('/bidding', 'material'),
        children: [
          { value: 'material_edit', label: '材料信息' },
          { value: 'material_detail', label: '材料详情字段' },
          { value: 'material_list_column', label: '材料管理列', nodeKind: 'list' },
          { value: 'material_audit_column', label: '上传审核列', nodeKind: 'list' },
          { value: 'borrow_audit_column', label: '借阅记录列', nodeKind: 'list' },
          { value: 'recycle_bin_column', label: '回收站列', nodeKind: 'list' }
        ]
      },
      {
        value: 'bidding_fee',
        label: menuLabel('/bidding', 'fee'),
        children: [
          { value: 'fee_list_column', label: '费用列表列', nodeKind: 'list' },
          { value: 'fee_form', label: '费用录入' },
          // 费用申请账号清单之下的备注/附件块（账号清单为固定子表，把表单切成上下两段）
          { value: 'fee_extra', label: '其他信息' },
          // 保证金专属分区（FeeForm 内独立表单块）：整块是否显示由费用类型决定（引擎无条件渲染
          // 能力，故条件留在页面），块内字段照常编排
          { value: 'fee_bond', label: '保证金信息' },
          // 延期申请为独立表单弹窗，与延期记录列表独立编排
          { value: 'extension_apply', label: '延期申请' },
          { value: 'extension_column', label: '延期记录列', nodeKind: 'list' },
          // 投标还款申请为独立表单弹窗（四种费用都可申请）
          { value: 'repay_apply', label: '还款申请' }
          // 转项目成本走固定的「其他支出 / 通用结算支出」抽屉（TransferExpenseDrawer），不入编排
        ]
      },
      {
        value: 'bidding_assign',
        label: menuLabel('/bidding', 'assign-owner'),
        children: [
          {
            value: 'list_column',
            label: `列表列（与${menuLabel('/bidding', 'pending-init')}共用）`,
            nodeKind: 'list'
          },
          { value: 'assign_basic', label: '立项分配信息', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'contract',
    label: menuLabel('/contract'),
    children: [
      {
        value: 'contract_list',
        label: menuLabel('/contract', 'list'),
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          // 作废抽屉（ContractVoidDrawer）：流程作废 / 发起合同作废共用的原因表单
          { value: 'contract_void', label: '合同作废' },
          // 终止抽屉（ContractTerminateDrawer）：已归档合同只能走终止流程
          { value: 'contract_terminate', label: '合同终止' }
        ]
      },
      {
        value: 'contract_detail',
        label: '合同详情',
        children: [
          // 「金额与周期」是基本信息内的分节容器（ctGroup 151），字段挂在 basic_info 位置下，无独立节点
          { value: 'basic_info', label: '合同基本信息' },
          { value: 'renewal_column', label: '续签/顺延列', nodeKind: 'list' }
        ]
      },
      {
        value: 'contract_draft',
        label: '合同起拟',
        // 交付信息随「交付业务类别」取两套字段：支撑型/自营型、紧密型，各自独立编排位置
        // 条件必填（驻点/垫资/税金其他）走运行时联动规则，不再硬编码 schema
        children: [
          { value: 'delivery_support', label: '交付信息（支撑型/自营型）' },
          { value: 'delivery_tight', label: '交付信息（紧密型）' }
        ]
      },
      {
        value: 'contract_archive',
        label: menuLabel('/contract', 'archive'),
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'archive_basic', label: '归档记录信息', nodeKind: 'list' },
          { value: 'archive_apply', label: '归档申请' }
        ]
      },
      {
        value: 'contract_blank_draft_approval',
        label: menuLabel('/contract', 'blank-draft-approval'),
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          // 发起申请为独立表单弹窗，字段独立编排
          { value: 'apply_form', label: '发起申请' }
        ]
      },
      {
        value: 'contract_panorama',
        label: menuLabel('/contract', 'panorama'),
        children: [
          { value: 'related_contract_column', label: '关联合同清单列', nodeKind: 'list' },
          { value: 'delivery_column', label: '交付项目列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'organization',
    label: menuLabel('/organization-template'),
    children: [
      {
        value: 'org_department',
        label: menuLabel('/organization-template', 'department'),
        children: [
          { value: 'dept_list', label: '列表列', nodeKind: 'list' },
          { value: 'dept_basic', label: '部门信息', nodeKind: 'list' }
        ]
      },
      {
        value: 'org_position',
        label: menuLabel('/organization-template', 'position'),
        children: [
          { value: 'position_list', label: '列表列', nodeKind: 'list' },
          { value: 'position_basic', label: '导出列', nodeKind: 'list' }
        ]
      },
      {
        value: 'org_user',
        label: menuLabel('/organization-template', 'user'),
        children: [
          { value: 'user_list', label: '列表列', nodeKind: 'list' },
          { value: 'user_basic', label: '用户信息', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'permission',
    label: menuLabel('/permission-template'),
    children: [
      {
        value: 'perm_menu',
        label: menuLabel('/permission-template', 'menu'),
        children: [
          { value: 'menu_list', label: '列表列', nodeKind: 'list' },
          { value: 'menu_basic', label: '菜单信息', nodeKind: 'list' }
        ]
      },
      {
        value: 'perm_role',
        label: menuLabel('/permission-template', 'role'),
        children: [
          { value: 'role_list', label: '列表列', nodeKind: 'list' },
          { value: 'role_basic', label: '导出列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'system_config',
    label: menuLabel('/system-config'),
    children: [
      {
        value: 'sys_dict',
        label: menuLabel('/system-config', 'dictionary'),
        children: [
          // 字典项导出跟随列表列（3.5.8.8-9），不再提供独立的「导出列」位置
          { value: 'dict_item_list', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'sys_crawler',
        label: menuLabel('/system-config', 'crawler'),
        children: [
          { value: 'crawler_list', label: '列表列', nodeKind: 'list' },
          { value: 'crawler_basic', label: '导出列', nodeKind: 'list' }
        ]
      },
      {
        value: 'sys_assign_rule',
        label: menuLabel('/system-config', 'assign-rule'),
        children: [{ value: 'rule_basic', label: '分配规则信息' }]
      },
      {
        value: 'sys_contract_subject',
        label: menuLabel('/system-config', 'contract-subject'),
        children: [
          // subject_list：真实列表列(零偏差)，DynamicTable 读取
          { value: 'subject_list', label: '列表列', nodeKind: 'list' },
          // subject_basic：表单字段(form)，同源驱动新增/编辑表单、导入模板、导出主体列
          { value: 'subject_basic', label: '合同主体信息' }
        ]
      },
      {
        value: 'sys_bidding_unit_subject',
        label: menuLabel('/system-config', 'bidding-unit-subject'),
        children: [
          // 与合同主体同构：subject_list 驱动列表与导出列，subject_basic 驱动导入模板
          { value: 'subject_list', label: '列表列', nodeKind: 'list' },
          { value: 'subject_basic', label: '投标单位主体信息' }
        ]
      },
      {
        // 招投标立项分配接收人：config_list 驱动列表与导出列，config_basic 驱动新增/编辑表单与导入模板
        value: 'sys_bidding_assign_receiver',
        label: menuLabel('/system-config', 'bidding-assign-receiver'),
        children: [
          { value: 'config_list', label: '列表列', nodeKind: 'list' },
          { value: 'config_basic', label: '接收人配置信息' }
        ]
      },
      {
        // 线索分配查看范围：与招投标立项分配接收人同构，config_list 驱动列表与导出列，config_basic 驱动表单与导入模板
        value: 'sys_clue_view_scope',
        label: menuLabel('/system-config', 'clue-view-scope'),
        children: [
          { value: 'config_list', label: '列表列', nodeKind: 'list' },
          { value: 'config_basic', label: '查看范围配置信息' }
        ]
      },
      {
        // 商机分配查看范围：同上
        value: 'sys_opportunity_view_scope',
        label: menuLabel('/system-config', 'opportunity-view-scope'),
        children: [
          { value: 'config_list', label: '列表列', nodeKind: 'list' },
          { value: 'config_basic', label: '查看范围配置信息' }
        ]
      }
    ]
  }
]

/**
 * 按三段编码从位置目录解析所属位置六字段
 * 与字段位置配置复用同一套 PLACEMENT_CATALOG，保证模块/菜单/子页面/子模块逻辑一致
 */
export function loc(menu, subPage, subModule) {
  const menuNode = PLACEMENT_CATALOG.find((n) => n.value === menu)
  const subPageNode = menuNode?.children?.find((n) => n.value === subPage)
  const subModuleNode = subPageNode?.children?.find((n) => n.value === subModule)
  return {
    menu,
    menuName: menuNode?.label || '',
    subPage,
    subPageName: subPageNode?.label || '',
    subModule,
    subModuleName: subModuleNode?.label || ''
  }
}
