/** 线索与商机：来源、审核、分配、跟进、公海、作废、转化审批、判重、状态流转 */
module.exports = {
  title: '线索与商机：来源 → 分配 → 跟进 / 公海 → 转商机审批 → 商机状态流转 → 转招投标',
  subtitle:
    '超时释放按最近一次跟进时间计算（没有跟进则按创建时间），线索与商机各自配置天数（1~365 天，默认 90 天、默认停用）。公海认领后负责人即认领人。线索转商机的客户单位和完整商机字段先存在申请单里，通过才写回线索并生成商机。',
  lanes: [
    ['线索来源与分配', 0, 1],
    ['线索跟进与转化', 2, 3, '#fbfaf6'],
    ['商机', 4, 6]
  ],
  nodes: [
    ['crawler', '爬虫抓取\n招标 / 采购公告', 0, 0, 'rule'],
    ['audit', '爬虫线索审核\n审核状态：待审核', 1, 0, 'approval'],
    ['crawlerRule', '爬虫线索分配\n按线索地区省份匹配', 2, 0, 'rule'],
    ['pending', '线索分配（待分配）\n手动 / 批量分配\n可参考系统推荐负责人', 3, 0, 'action'],

    ['manual', '手工录入线索\n创建人 = 当前登录人', 0, 1, 'action'],
    ['invalid', '审核无效\n可重新标记为有效', 1, 1, 'state'],
    ['clueRule', '线索分配规则\n仅按地域，客户单位不参与\n跳过停用人员', 2, 1, 'rule'],
    ['clue', '线索（已分配）\n有效状态：有效\n转化状态：未转化', 3, 1, 'entity'],
    ['convSubmit', '提交转商机\n补选客户单位\n申请单存完整商机字段', 4, 1, 'action'],
    ['clueConv', '线索转商机审批\n节点：线索转化审批\n转化状态：审批中', 5, 1, 'approval'],
    ['converted', '已转商机\n客户单位写回线索', 6, 1, 'state'],

    ['expiry', '合同到期线索\n优先归合同市场人员\n（离职转其上级）', 0, 2, 'outer'],
    ['void', '线索作废\n有效状态：无效（替代删除）\n可恢复', 2, 2, 'state'],
    ['stale', '超时释放规则\n未跟进超过 N 天', 3, 2, 'rule'],
    ['follow', '线索跟进记录\n更新最近跟进时间', 4, 2, 'action'],
    ['rejected', '已驳回（须填意见）\n可再次提交，旧单留痕', 5, 2, 'state'],

    ['loss', '投标未中标线索\n规则启用时生成', 0, 3, 'outer'],
    ['sea', '线索公海池\n有效、无负责人、未转化', 3, 3, 'state'],

    ['oppManual', '手工新增 / 导入商机\n不接受指定负责人', 0, 4, 'action'],
    ['dup', '判重\n客户单位 + 联系人姓名', 1, 4, 'rule'],
    ['owner', '负责人归属\n线索转入：沿用线索负责人\n手工录入：归属创建人', 2, 4, 'rule'],
    ['opp', '商机\n待跟进 → 跟进中 → 谈判中', 3, 4, 'entity'],
    ['oppConv', '商机转招投标审批\n仅谈判中可发起\n节点：商机转招投标审批', 4, 4, 'approval'],
    ['toBid', '状态：转招投标\n不可再手动调整', 5, 4, 'state'],
    ['bidAssign', '招投标立项分配\n（进入招投标模块）', 6, 4, 'outer'],

    ['dupAppr', '重复商机创建审批\n通过才生成商机', 1, 5, 'approval'],
    ['oppStale', '超时释放规则\n未跟进超过 N 天', 3, 5, 'rule'],
    ['oppFollow', '商机跟进记录', 4, 5, 'action'],
    ['adjust', '手动调整状态\n跟进类 / 结果类 / 作废', 5, 5, 'action'],

    ['oppSea', '商机公海池\n有效、无负责人、待跟进', 3, 6, 'state'],
    ['oppVoid', '作废\n须填作废原因\n可恢复到作废前状态', 4, 6, 'state'],
    ['oppEnd', '已赢单 / 已输单 / 已终止', 5, 6, 'state']
  ],
  edges: [
    ['crawler', 'audit', '进入审核'],
    ['audit', 'crawlerRule', '标记有效'],
    ['audit', 'invalid', '标记无效'],
    ['invalid', 'crawlerRule', '重新标记有效'],
    ['crawlerRule', 'pending', '未命中', 'trigger'],
    ['crawlerRule', 'clue', '命中', 'trigger'],
    ['manual', 'clueRule', '新建'],
    ['expiry', 'clueRule', '无市场人员时', 'trigger'],
    ['loss', 'clueRule', '自动生成', 'trigger'],
    ['clueRule', 'clue', '命中', 'trigger'],
    ['clueRule', 'pending', '未命中', 'trigger'],
    ['pending', 'clue', '分配负责人'],

    ['clue', 'follow', '跟进'],
    ['clue', 'void', '作废'],
    ['clue', 'stale', '', 'trigger'],
    ['stale', 'sea', '释放：清空负责人', 'trigger'],
    ['sea', 'clue', '认领'],
    ['clue', 'convSubmit', '转商机'],
    ['convSubmit', 'clueConv', ''],
    ['clueConv', 'rejected', '驳回'],
    ['rejected', 'convSubmit', '重新提交'],
    ['clueConv', 'converted', '通过'],
    ['converted', 'owner', '生成商机'],

    ['oppManual', 'dup', '提交'],
    ['dup', 'owner', '不重复'],
    ['dup', 'dupAppr', '重复'],
    ['dupAppr', 'owner', '通过'],
    ['owner', 'opp', '写入负责人', 'write'],
    ['opp', 'oppConv', '谈判中提交'],
    ['oppConv', 'toBid', '通过'],
    ['toBid', 'bidAssign', ''],
    ['opp', 'oppFollow', '跟进'],
    ['opp', 'oppStale', '', 'trigger'],
    ['oppStale', 'oppSea', '释放', 'trigger'],
    ['oppSea', 'opp', '认领'],
    ['opp', 'adjust', ''],
    ['adjust', 'oppEnd', '结果类'],
    ['adjust', 'oppVoid', '作废']
  ]
}
