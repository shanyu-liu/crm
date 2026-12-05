/** 投标费用：申请 → 审批 → 出款 → 台账，以及各去向的审批、落账、延期与超期循环 */
module.exports = {
  title: '投标费用流程：申请 → 审批 → 出款 → 台账 → 各去向审批落账',
  subtitle:
    '所有去向都从「可用额度 = 未确认金额 − 确认流程中金额」里扣：提交即计入确认流程中，审批通过才冲减未确认金额；任一审批驳回都必须填写意见，并释放占用的额度。同一笔费用有在途申请时不能终止支付。四类费用各自能走哪些去向见「03 四类费用转化去向」。',
  lanes: [
    ['费用申请与出款', 0, 1],
    ['费用去向（冲减未确认金额）', 2, 5, '#fbfaf6']
  ],
  nodes: [
    ['proj', '招投标项目\n立项通过、未作废', 0, 0, 'outer'],
    ['draft', '新增费用申请\n申请状态：未提交\n出款状态：业务单填写中', 1, 0, 'action'],
    ['submit', '提交（表单锁定）\n申请：已提交 / 出款：业务单审核中\n整笔计入确认流程中', 2, 0, 'action'],
    ['appr', '费用申请审批\n节点：业务单审核', 3, 0, 'approval'],
    ['payout', '申请：审批通过\n出款：财务出款中', 4, 0, 'state'],
    ['paid', '出款成功\n申请金额转为未确认金额', 5, 0, 'state'],
    ['ledger', '费用台账\n未确认 / 已还款 / 已转金额\n预计回款时间', 6, 0, 'entity'],

    ['voidA', '费用作废审批\n仅未提交的申请可作废', 1, 1, 'approval'],
    ['reject', '驳回（须填意见）\n退回未提交 / 业务单填写中\n修改后可重新提交', 3, 1, 'state'],
    ['term', '终止支付审批\n尚未出款、无在途申请\n且没有还款 / 结转记录', 4, 1, 'approval'],
    ['termed', '出款状态：已终止\n未确认金额清零\n之后不可再操作', 5, 1, 'state'],
    ['quota', '可用额度\n= 未确认 − 确认流程中', 6, 1, 'state'],

    ['repay', '申请还款\n四类费用均可', 0, 2, 'action'],
    ['conv', '费用转化（拆分）\n提交即拆出新费用\n（审批中）', 1, 2, 'action'],
    ['toCost', '转项目成本\n选项目类型 + 交付项目\n填结算明细', 2, 2, 'action'],
    ['reimb', '经营费用报销\n填报销类型 + 预算科目', 3, 2, 'action'],
    ['ext', '延期申请（保证金类）\n新日期最多推后 6 个月\n同时只能有一笔在审', 5, 2, 'action'],

    ['repayAppr', '还款审批\n节点：还款审批', 0, 3, 'approval'],
    ['convAppr', '费用转化审批\n节点：费用转化审批', 1, 3, 'approval'],
    ['costAppr', '结转审批\n节点：结转审批', 2, 3, 'approval'],
    ['reimbAppr', '经营费用报销审批', 3, 3, 'approval'],
    ['post', '审批通过落账\n已还款 / 已转金额 累加\n未确认金额 冲减', 4, 3, 'state'],
    ['extAppr', '延期审批\n节点：延期审批', 5, 3, 'approval'],

    ['newFee', '拆出的新费用\n出款状态：无需出款\n进入台账，可继续流转', 1, 4, 'entity'],
    ['costKind', '按项目类型分流\n公司承担 / 客户、下游承担\n自营型', 2, 4, 'rule'],
    ['cash', '通用结算支出\n合计 ≤ 现金流剩余额度\n（交付项目金额 30%）', 3, 4, 'rule'],
    ['redispatch', '关闭旧回款提醒\n按新日期重派到期预警', 5, 4, 'state'],
    ['overdue', '超期判定\n预计回款时间已过\n且未确认金额 > 0', 6, 4, 'rule'],

    ['other', '其他支出\n不占现金流额度', 2, 5, 'state'],
    ['delivery', '交付项目成本', 3, 5, 'outer'],
    ['feedback', '超期反馈审批\n节点：财务审批\n通过：到提醒时间再派待办', 5, 5, 'approval'],
    ['todo', '保证金超期待办\n派给费用申请人\n还清 / 延期 / 终止后自动关闭', 6, 5, 'state']
  ],
  edges: [
    ['proj', 'draft', '关联项目'],
    ['draft', 'submit', '提交'],
    ['draft', 'voidA', '作废'],
    ['submit', 'appr', ''],
    ['appr', 'payout', '通过'],
    ['appr', 'reject', '驳回'],
    ['reject', 'draft', '修改重提'],
    ['payout', 'paid', '财务出款'],
    ['payout', 'term', '未出款时可申请'],
    ['term', 'termed', '通过'],
    ['termed', 'ledger', '清零', 'write'],
    ['paid', 'ledger', '形成未确认金额', 'money'],
    ['ledger', 'quota', '计算'],

    ['quota', 'repay', '', 'money'],
    ['quota', 'conv', '', 'money'],
    ['quota', 'toCost', '', 'money'],
    ['quota', 'reimb', '金额 ≤ 可用额度', 'money'],
    ['ledger', 'ext', '保证金类'],

    ['repay', 'repayAppr', '提交'],
    ['conv', 'convAppr', '提交'],
    ['toCost', 'costAppr', '提交'],
    ['reimb', 'reimbAppr', '提交'],
    ['ext', 'extAppr', '提交'],

    ['reimbAppr', 'post', '通过', 'money'],
    ['costAppr', 'post', '', 'money'],
    ['convAppr', 'post', '', 'money'],
    ['repayAppr', 'post', '通过', 'money'],
    ['post', 'ledger', '回写台账', 'money'],

    ['convAppr', 'newFee', '通过：新费用生效', 'money'],
    ['costAppr', 'costKind', '通过'],
    ['costKind', 'other', '公司承担'],
    ['costKind', 'cash', '客户 / 下游承担、自营'],
    ['other', 'delivery', '', 'money'],
    ['cash', 'delivery', '占用额度', 'money'],

    ['extAppr', 'redispatch', '通过：改预计回款时间'],
    ['extAppr', 'ledger', '', 'write'],
    ['redispatch', 'overdue', '按新日期判定', 'trigger'],
    ['overdue', 'todo', '生成待办', 'trigger'],
    ['todo', 'feedback', '填未还原因 + 下次提醒时间'],
    ['feedback', 'todo', '到期再派', 'trigger']
  ]
}
