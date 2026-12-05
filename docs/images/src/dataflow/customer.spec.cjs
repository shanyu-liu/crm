/** 客户：客户 / 关键人 / 经营单元的审批入库、协同归属、下游引用、拜访与全景汇总 */
module.exports = {
  title: '客户：审批入库 → 关键人 / 经营单元 → 协同归属 → 下游引用 → 拜访 → 全景汇总',
  subtitle:
    '客户、关键人、经营单元的新增和编辑都走单节点审批（停用 / 启用不走审批）。新增的记录立即入库但下游不可选；编辑的改动先存在申请单里，通过才写回。客户名称全系统唯一。',
  lanes: [
    ['客户档案', 0, 1],
    ['关键人与经营单元', 2, 3, '#fbfaf6'],
    ['归属、引用与汇总', 4, 5]
  ],
  nodes: [
    ['apply', '新增客户\n立即入库，标「审批中」\n下游下拉不可选', 0, 0, 'action'],
    ['check', '名称全系统唯一\n含审批中 / 已驳回\n及他人在途改名', 1, 0, 'rule'],
    ['appr', '客户审批（单节点）', 2, 0, 'approval'],
    ['customer', '客户档案（已通过）\n上级公司 / 客户类别 / 等级', 3, 0, 'entity'],
    ['tree', '上下级客户\n（集团层级）', 4, 0, 'entity'],
    ['delete', '删除客户\n有下级 / 在途审批 / 关联业务\n时不可删', 5, 0, 'rule'],
    ['cascade', '删除时级联清理\n经营单元 / 交付项目', 6, 0, 'state'],

    ['edit', '编辑客户\n改动只存进申请单\n原数据照常生效', 0, 1, 'action'],
    ['rej', '驳回\n新增：修改后重提\n编辑：变更丢弃', 2, 1, 'state'],

    ['kpApply', '新增 / 编辑关键人', 0, 2, 'action'],
    ['kpAppr', '关键人审批（单节点）', 1, 2, 'approval'],
    ['kp', '关键人\n所属类别 / 参与交付项目', 2, 2, 'entity'],

    ['unitApply', '新增 / 编辑经营单元', 0, 3, 'action'],
    ['unitAppr', '经营单元审批（单节点）', 1, 3, 'approval'],
    ['unit', '甲方经营单元\n非法人组织树\n同客户同层级不重名', 2, 3, 'entity'],
    ['delivery', '交付项目\n关联合同 + 经营单元\n服务人数只算进行中', 3, 3, 'entity'],

    ['assignee', '协同归属\n主客户经理 + 人员 / 部门\n选部门含下级在职人员', 0, 4, 'rule'],
    ['options', '下游选择客户\n默认只给已通过', 2, 4, 'rule'],
    ['opp', '线索 / 商机 / 招投标\n引用客户单位', 3, 4, 'outer'],
    ['contract', '收入合同\n挂客户 + 经营单元', 4, 4, 'outer'],

    ['visit', '拜访记录\n申请人 = 当前登录人', 1, 5, 'action'],
    ['vtodo', '拜访待办\n按截止时间派工作台提醒\n反馈 / 废弃时关闭', 2, 5, 'action'],
    ['panorama', '客户全景\n组织树 + 经营数据汇总', 4, 5, 'state']
  ],
  edges: [
    ['apply', 'check', '提交'],
    ['edit', 'check', '提交'],
    ['check', 'appr', '通过校验'],
    ['appr', 'customer', '通过：生效 / 写回变更'],
    ['appr', 'rej', '驳回'],
    ['rej', 'apply', '修改重提'],
    ['customer', 'tree', '设置上级', 'write'],
    ['tree', 'delete', '有下级则拦截', 'trigger'],
    ['delete', 'cascade', '删除'],

    ['kpApply', 'kpAppr', '提交'],
    ['kpAppr', 'kp', '通过'],
    ['kp', 'customer', '归属客户', 'write'],
    ['unitApply', 'unitAppr', '提交'],
    ['unitAppr', 'unit', '通过'],
    ['unit', 'customer', '归属客户', 'write'],
    ['unit', 'delivery', '归属单元', 'write'],

    ['assignee', 'customer', '归属客户经理', 'write'],
    ['customer', 'options', '已通过', 'write'],
    ['options', 'opp', '可选'],
    ['options', 'contract', '可选'],
    ['unit', 'contract', '合同打标单元', 'write'],
    ['contract', 'delivery', '生成交付项目'],

    ['customer', 'visit', '拜访'],
    ['visit', 'vtodo', '添加待办'],
    ['contract', 'panorama', '金额汇总', 'write'],
    ['delivery', 'panorama', '服务人数汇总', 'write'],
    ['visit', 'panorama', '拜访汇总', 'write']
  ]
}
