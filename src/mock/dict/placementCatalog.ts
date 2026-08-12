// @ts-nocheck
/**
 * 字段位置目录 + 位置解析 helper（零依赖基础层）
 * 从 dictionary.ts / dictionaryPlacement.ts 抽出，打破两者的循环依赖：
 * 二者均从本文件 import，本文件不 import 任何 mock 模块。
 */

// ==================== 位置目录：菜单 → 子页面 → 子模块 ====================
// 子页面/子模块不在路由中，此处静态维护，供级联选择器使用
export const PLACEMENT_CATALOG = [
  {
    value: 'customer',
    label: '客户管理',
    children: [
      {
        value: 'customer_list',
        label: '客户档案',
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'customer_detail',
        label: '客户详情',
        children: [
          { value: 'basic_info', label: '基本信息' },
          { value: 'demand_info', label: '客户需求信息' },
          { value: 'key_person', label: '关键人信息' },
          // nodeKind='list'：列表类位置，画布切换为「列表列编排器」；不填默认 'form'（表单位置）
          { value: 'rel_opportunity', label: '关联商机列表', nodeKind: 'list' },
          { value: 'rel_visit', label: '拜访记录列表', nodeKind: 'list' },
          { value: 'rel_contract', label: '关联合同列表', nodeKind: 'list' },
          { value: 'rel_keyperson', label: '关键人列表', nodeKind: 'list' },
          { value: 'rel_subcustomer', label: '下级客户列表', nodeKind: 'list' },
          { value: 'delivery_project_column', label: '关键人交付项目列', nodeKind: 'list' },
          { value: 'visit_todo_column', label: '拜访待办清单列', nodeKind: 'list' }
        ]
      },
      {
        value: 'visit_record',
        label: '拜访记录',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'visit_basic', label: '拜访基本信息' },
          { value: 'todo_column', label: '待办清单列', nodeKind: 'list' },
          { value: 'todo_feedback', label: '待办反馈填写' }
        ]
      },
      {
        value: 'customer_panorama',
        label: '客户全景',
        children: [{ value: 'panorama_overview', label: '全景概览', nodeKind: 'list' }]
      }
    ]
  },
  {
    value: 'clue',
    label: '线索管理',
    children: [
      {
        value: 'clue_list',
        label: '线索列表',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'clue_basic', label: '线索录入' },
          // clue_detail：详情态独立位置，与录入态 clue_basic 分离编排（同 credit_basic / credit_basic_detail 模式）
          { value: 'clue_detail', label: '线索详情' },
          { value: 'clue_follow', label: '线索跟进' }
        ]
      },
      {
        value: 'clue_pending',
        label: '待分配线索',
        children: [
          // 该页仅一张列表，详情走统一的线索详情抽屉（clue_detail），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'clue_sea',
        label: '线索公海',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'clue_crawler_audit',
        label: '爬虫线索审核',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'opportunity',
    label: '商机管理',
    children: [
      {
        value: 'opportunity_list',
        label: '商机列表',
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'opportunity_detail',
        label: '商机详情',
        children: [
          // 成本测算区真实形态即版本历史表（cost_estimation_column）；跟进记录为动态时间轴；
          // 阶段调整为含条件必填的独立操作弹窗（引擎受限，与交付信息同类）——均无静态可编排字段，故不设 field 节点
          { value: 'basic_info', label: '基本信息' },
          { value: 'cost_estimation_column', label: '成本测算列', nodeKind: 'list' }
        ]
      },
      {
        value: 'opportunity_conflict',
        label: '认领冲突处理',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'conflict_basic', label: '冲突记录信息', nodeKind: 'list' },
          { value: 'resolve_opportunity_column', label: '裁决冲突商机列', nodeKind: 'list' }
        ]
      },
      {
        value: 'opportunity_pending',
        label: '待分配商机',
        children: [
          // 详情复用商机详情（opportunity_detail/basic_info），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      },
      {
        value: 'opportunity_sea',
        label: '商机公海',
        children: [
          // 公海详情复用商机详情基本信息（OpportunityBasicInfo→opportunity_detail/basic_info），无独立可编排字段
          { value: 'list_column', label: '列表列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'bidding',
    label: '招投标管理',
    children: [
      {
        value: 'bidding_list',
        label: '招投标列表',
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'bidding_detail',
        label: '招投标详情',
        children: [
          { value: 'basic_info', label: '基本信息' },
          { value: 'bid_doc_making', label: '标书制作' },
          { value: 'result', label: '开标结果' },
          { value: 'result_attribution', label: '未中标/废标归因' },
          { value: 'review', label: '开标复盘' },
          { value: 'challenge', label: '开标质疑' },
          { value: 'attribution', label: '归属分配' },
          { value: 'competitor_column', label: '竞对信息列', nodeKind: 'list' },
          { value: 'fee_column', label: '投标费用列', nodeKind: 'list' },
          { value: 'challenge_column', label: '开标质疑列', nodeKind: 'list' },
          { value: 'improvement_column', label: '改进措施列', nodeKind: 'list' },
          { value: 'document_column', label: '招标文件列', nodeKind: 'list' },
          { value: 'bid_doc_section_column', label: '标书章节列', nodeKind: 'list' }
        ]
      },
      {
        value: 'bidding_credit',
        label: '企业资信库',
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
        value: 'bidding_material',
        label: '标书材料库',
        children: [
          { value: 'material_edit', label: '材料信息' },
          { value: 'material_detail', label: '材料详情字段' },
          { value: 'material_list_column', label: '材料管理列', nodeKind: 'list' },
          { value: 'material_audit_column', label: '上传审核列', nodeKind: 'list' },
          { value: 'borrow_audit_column', label: '借阅申请列', nodeKind: 'list' },
          { value: 'recycle_bin_column', label: '回收站列', nodeKind: 'list' }
        ]
      },
      {
        value: 'bidding_fee',
        label: '投标费用',
        children: [
          { value: 'fee_list_column', label: '费用列表列', nodeKind: 'list' },
          { value: 'seal_list_column', label: '用印列表列', nodeKind: 'list' },
          { value: 'fee_form', label: '费用录入' },
          { value: 'seal_form', label: '用章申请' },
          // 延期申请为独立表单弹窗，与延期记录列表独立编排
          { value: 'extension_apply', label: '延期申请' },
          { value: 'extension_column', label: '延期记录列', nodeKind: 'list' }
        ]
      },
      {
        value: 'bidding_assign',
        label: '立项分配',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'assign_basic', label: '立项分配信息', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'contract',
    label: '合同管理',
    children: [
      {
        value: 'contract_list',
        label: '合同列表',
        children: [{ value: 'list_column', label: '列表列', nodeKind: 'list' }]
      },
      {
        value: 'contract_detail',
        label: '合同详情',
        children: [
          // 「金额与周期」是基本信息内的分节容器（ctGroup 151），字段挂在 basic_info 位置下，无独立节点
          { value: 'basic_info', label: '合同基本信息' },
          { value: 'payment_column', label: '回款情况列', nodeKind: 'list' },
          { value: 'invoice_column', label: '发票记录列', nodeKind: 'list' },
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
        value: 'contract_approval',
        label: '合同审批',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'approval_basic', label: '待审批信息', nodeKind: 'list' },
          { value: 'approval_history_column', label: '审批流转历史列', nodeKind: 'list' }
        ]
      },
      {
        value: 'contract_archive',
        label: '合同归档',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          { value: 'archive_basic', label: '归档记录信息', nodeKind: 'list' },
          // 申请/确认为两个独立表单弹窗，字段与列表态独立编排
          { value: 'archive_apply', label: '归档申请' },
          { value: 'archive_confirm', label: '归档确认' }
        ]
      },
      {
        value: 'contract_blank_draft_approval',
        label: '无合同起拟审批',
        children: [
          { value: 'list_column', label: '列表列', nodeKind: 'list' },
          // 发起申请为独立表单弹窗，字段独立编排
          { value: 'apply_form', label: '发起申请' }
        ]
      },
      {
        value: 'contract_panorama',
        label: '合同全景',
        children: [
          { value: 'related_contract_column', label: '关联合同清单列', nodeKind: 'list' },
          { value: 'invoice_column', label: '开票明细列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'organization',
    label: '组织管理',
    children: [
      {
        value: 'org_department',
        label: '部门管理',
        children: [
          { value: 'dept_list', label: '列表列', nodeKind: 'list' },
          { value: 'dept_basic', label: '部门信息', nodeKind: 'list' }
        ]
      },
      {
        value: 'org_position',
        label: '职位管理',
        children: [
          { value: 'position_list', label: '列表列', nodeKind: 'list' },
          { value: 'position_basic', label: '导出列', nodeKind: 'list' }
        ]
      },
      {
        value: 'org_user',
        label: '用户管理',
        children: [
          { value: 'user_list', label: '列表列', nodeKind: 'list' },
          { value: 'user_basic', label: '用户信息', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'permission',
    label: '权限管理',
    children: [
      {
        value: 'perm_menu',
        label: '菜单管理',
        children: [
          { value: 'menu_list', label: '列表列', nodeKind: 'list' },
          { value: 'menu_basic', label: '菜单信息', nodeKind: 'list' }
        ]
      },
      {
        value: 'perm_role',
        label: '角色管理',
        children: [
          { value: 'role_list', label: '列表列', nodeKind: 'list' },
          { value: 'role_basic', label: '导出列', nodeKind: 'list' }
        ]
      }
    ]
  },
  {
    value: 'system_config',
    label: '系统配置',
    children: [
      {
        value: 'sys_dict',
        label: '字典管理',
        children: [
          { value: 'dict_item_list', label: '列表列', nodeKind: 'list' },
          { value: 'dict_item_basic', label: '导出列', nodeKind: 'list' }
        ]
      },
      {
        value: 'sys_crawler',
        label: '爬虫配置',
        children: [
          { value: 'crawler_list', label: '列表列', nodeKind: 'list' },
          { value: 'crawler_basic', label: '导出列', nodeKind: 'list' }
        ]
      },
      {
        value: 'sys_assign_rule',
        label: '分配规则配置',
        children: [{ value: 'rule_basic', label: '分配规则信息', nodeKind: 'list' }]
      },
      {
        value: 'sys_contract_subject',
        label: '合同主体',
        children: [
          // subject_list：真实列表列(零偏差)，DynamicTable 读取
          { value: 'subject_list', label: '列表列', nodeKind: 'list' },
          // subject_basic：表单字段(form)，同源驱动新增/编辑表单、导入模板、导出主体列
          { value: 'subject_basic', label: '合同主体信息' }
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
