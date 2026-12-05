/** 往来款：到款、冻结、领款审核与撤回、往来付款三节点审批，全部围绕剩余可领款 */
module.exports = {
  title: '往来款：到款 → 领款审核 / 撤回 → 往来付款三节点审批，全部围绕剩余可领款',
  subtitle:
    '剩余可领款、冻结金额、到款状态都在读取时计算，不单独存。领款和付款都是「提交即占用、驳回 / 撤回 / 作废即释放」。往来款与投标费用互相独立，只是领款和付款的结算明细都要挂到一个招投标项目和费用类型（TB / LY / DLF）上。',
  lanes: [
    ['到款', 0, 1],
    ['领款', 2, 3, '#fbfaf6'],
    ['往来付款', 4, 5]
  ],
  nodes: [
    ['bank', '银行到款流水\n（外部系统导入）', 0, 0, 'outer'],
    ['receipt', '往来收款（到款）\n打款客户 / 对方账号\n收款主体 / 总金额', 1, 0, 'entity'],
    ['remain', '剩余可领款\n= 总额 − 已领 − 领款审核中\n− 冻结 − 往来出款', 2, 0, 'state'],
    ['rstatus', '到款状态（按剩余派生）\n待领款 / 未领完 / 已领完', 3, 0, 'state'],
    ['freeze', '冻结流水\n（外部同步，只读）', 2, 1, 'outer'],

    ['bidding', '招投标项目\n（未作废）', 0, 2, 'outer'],
    ['claim', '确认收款（领款）\n费用类型 TB / LY / DLF 必填\n必须关联招投标项目', 1, 2, 'action'],
    ['claimAppr', '领款审核\n审核中：占用剩余可领款', 2, 2, 'approval'],
    ['claimed', '审核通过：计入已领\n往来收款列表多一行\n（一次领款一行）', 3, 2, 'state'],
    ['withdraw', '申请撤回\n须填原因，整笔撤回', 4, 2, 'action'],
    ['wAppr', '领款撤回审核\n审核期间仍算已领', 5, 2, 'approval'],
    ['wDone', '撤回成功\n金额退回剩余可领款\n移出往来收款列表', 6, 2, 'state'],

    ['claimReject', '驳回：释放占用\n领款人本人可重新提交', 2, 3, 'state'],
    ['wReject', '撤回被驳回\n维持已领，可再申请', 5, 3, 'state'],

    ['payDraft', '往来付款草稿\n可改可删，不占额度', 0, 4, 'action'],
    ['select', '关联往来收款（可多选）\n须同一打款客户 + 账号\n收款账号只能取打款信息', 1, 4, 'rule'],
    ['submit', '提交付款单\n金额 ≤ 所选剩余合计\n按顺序依次占满各收款', 2, 4, 'action'],
    ['n1', '业务单审核', 3, 4, 'approval'],
    ['n2', '出纳审核', 4, 4, 'approval'],
    ['n3', '财务出款', 5, 4, 'approval'],
    ['paid', '出款成功（终态）', 6, 4, 'state'],

    ['reject', '已驳回（任一节点）\n释放占用，可修改重提', 3, 5, 'state'],
    ['withdrawP', '已撤回（财务出款前）\n释放占用，可修改重提', 4, 5, 'state'],
    ['voidP', '已作废（终态）\n释放占用；财务出款后不可作废', 5, 5, 'state']
  ],
  edges: [
    ['bank', 'receipt', '导入'],
    ['receipt', 'remain', '计算'],
    ['freeze', 'remain', '扣减冻结', 'money'],
    ['remain', 'rstatus', '派生'],

    ['remain', 'claim', '金额 ≤ 剩余', 'money'],
    ['bidding', 'claim', '关联项目', 'write'],
    ['claim', 'claimAppr', '提交即占用'],
    ['claimAppr', 'claimed', '通过'],
    ['claimAppr', 'claimReject', '驳回'],
    ['claimed', 'remain', '计入已领', 'money'],
    ['claimed', 'withdraw', ''],
    ['withdraw', 'wAppr', ''],
    ['wAppr', 'wDone', '通过'],
    ['wAppr', 'wReject', '驳回'],
    ['wDone', 'remain', '退回额度', 'money'],

    ['receipt', 'select', '关联到款', 'write'],
    ['payDraft', 'select', ''],
    ['select', 'submit', ''],
    ['submit', 'n1', ''],
    ['n1', 'n2', '通过'],
    ['n2', 'n3', '通过'],
    ['n3', 'paid', '通过'],
    ['submit', 'remain', '计入往来出款', 'money'],
    ['n1', 'reject', '驳回'],
    ['n2', 'withdrawP', '申请人撤回'],
    ['reject', 'payDraft', '修改重提'],
    ['withdrawP', 'voidP', '作废']
  ]
}
