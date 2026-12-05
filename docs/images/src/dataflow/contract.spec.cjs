/** 收入合同：起拟校验、三节点审批、归档、变更 / 顺延 / 作废终止 / 续签、到期线索与交付 */
module.exports = {
  title: '收入合同：起拟 → 三节点审批 → 归档 → 变更 / 顺延 / 作废终止 / 续签 → 到期线索',
  subtitle:
    '九个状态：未提交 / 已提交 / 审批中 / 审批通过 / 扫描件已归档 / 已驳回 / 流程作废 / 合同作废 / 合同终止。变更、顺延、作废、终止审批期间合同状态不变，只挂「xx 审批中」标记，同一时间只能有一个在途流程。合同只有上下级挂靠，没有「主合同」。',
  lanes: [
    ['起拟与审批', 0, 1],
    ['生效后', 2, 4, '#fbfaf6']
  ],
  nodes: [
    ['bidding', '中标的招投标项目', 0, 0, 'outer'],
    ['draft', '新增合同（未提交）\n单项 / 框架 / 子合同 / 订单\n备忘录 / 附件 / 增补', 1, 0, 'action'],
    ['check', '送审完整性校验\n按字段编排 + 联动规则\n核对必填', 2, 0, 'rule'],
    ['appr', '合同审批（三节点）\n部门经理 → 法务 → 总经理\n已提交 → 审批中', 3, 0, 'approval'],
    ['eff', '审批通过（生效）', 4, 0, 'state'],
    ['archive', '档案归档\n申请 → 确认（可批量）', 5, 0, 'action'],
    ['archived', '扫描件已归档\n之后只能终止，不能作废', 6, 0, 'state'],

    ['customer', '客户 / 甲方经营单元\n上级公司、客户类别自动带出', 0, 1, 'outer'],
    ['parent', '上级挂靠规则\n子合同→框架；订单→框架/子合同\n备忘录/附件/增补→前三类', 1, 1, 'rule'],
    ['fee', '履约保证金\n按招投标项目汇总带入', 2, 1, 'outer'],
    ['rejected', '已驳回\n修改后重新提交', 3, 1, 'state'],
    ['flowVoid', '流程作废\n未提交 / 已驳回可直接作废\n无需审批', 4, 1, 'state'],

    ['change', '合同变更审批\n部门经理 → 法务 → 总经理', 1, 2, 'approval'],
    ['extend', '合同顺延审批\n部门经理 → 总经理', 2, 2, 'approval'],
    ['voidAppr', '作废 / 终止审批\n部门经理 → 总经理\n须填原因', 3, 2, 'approval'],
    ['renew', '续签\n起拟一份新合同\n（记录原合同）', 5, 2, 'action'],

    ['changeRes', '通过：变更写回合同\n驳回：变更丢弃', 1, 3, 'state'],
    ['extendRes', '通过：写入顺延到期日\n原结束日期不动', 2, 3, 'state'],
    ['voidRes', '通过：合同作废 / 合同终止\n驳回：保持原状态', 3, 3, 'state'],
    ['expiry', '到期线索规则\n到期前 N 天（含已到期）\n每个到期日只生成一次', 4, 3, 'rule'],
    ['clue', '合同到期线索\n归合同市场人员，离职转上级\n都没有则按地域分配', 5, 3, 'outer'],

    ['blank', '无合同报备审批\n（与合同解耦）', 0, 4, 'approval'],
    ['todo', '工作台待办\n按预计签订时间提醒申请人', 1, 4, 'outer'],
    ['delivery', '交付项目\n按合同 / 经营单元归集', 4, 4, 'outer'],
    ['panorama', '合同全景\n按关联组汇总交付项目\n作废合同的项目只列不计', 5, 4, 'state']
  ],
  edges: [
    ['bidding', 'draft', '关联中标项目', 'write'],
    ['customer', 'draft', '客户 / 单元', 'write'],
    ['parent', 'draft', '校验上级', 'trigger'],
    ['fee', 'draft', '带入', 'money'],
    ['draft', 'check', '提交'],
    ['check', 'appr', ''],
    ['appr', 'eff', '三节点通过'],
    ['appr', 'rejected', '任一节点驳回'],
    ['rejected', 'draft', '修改重提'],
    ['rejected', 'flowVoid', '作废'],
    ['eff', 'archive', ''],
    ['archive', 'archived', '确认'],

    ['eff', 'change', '编辑'],
    ['change', 'changeRes', ''],
    ['eff', 'extend', '顺延'],
    ['extend', 'extendRes', ''],
    ['eff', 'voidAppr', '作废 / 终止'],
    ['archived', 'voidAppr', '仅可终止'],
    ['voidAppr', 'voidRes', ''],
    ['eff', 'renew', '续签'],
    ['renew', 'draft', '新合同进入起拟'],
    ['eff', 'expiry', '到期日', 'trigger'],
    ['extendRes', 'expiry', '按新到期日重新扫描', 'trigger'],
    ['expiry', 'clue', '生成', 'trigger'],
    ['eff', 'delivery', '生成交付项目'],
    ['delivery', 'panorama', '汇总', 'write'],
    ['blank', 'todo', '通过', 'trigger']
  ]
}
