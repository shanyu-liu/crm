/** 总览：各大模块之间的数据流与回流 */
module.exports = {
  fileName: '01-CRM总览数据流（模块间）',
  title: 'CRM 总览数据流：线索 → 商机 → 招投标 → 合同 → 交付，以及回流为新线索',
  subtitle:
    '只画模块之间的数据传递；各模块内部细节见 02~07 分图。两条回流：未中标项目与即将到期的合同都会自动生成新线索。',
  lanes: [
    ['获客与转化', 0, 1],
    ['投标与履约', 2, 3, '#fbfaf6']
  ],
  nodes: [
    ['crawler', '爬虫抓取\n招标 / 采购公告', 0, 0, 'rule'],
    ['clue', '线索\n来源：爬虫 / 手工录入\n合同到期 / 投标未中标', 1, 0, 'entity'],
    ['clueConv', '线索转商机审批', 2, 0, 'approval'],
    ['opp', '商机\n待跟进 → 跟进中 → 谈判中\n→ 赢单 / 输单 / 终止', 3, 0, 'entity'],
    ['oppConv', '商机转招投标审批\n（谈判中可发起）', 4, 0, 'approval'],
    ['assign', '招投标立项分配\n指定投标负责人', 5, 0, 'action'],

    ['sea', '公海池\n超时未跟进释放 / 认领', 1, 1, 'state'],
    ['customer', '客户档案\n关键人 / 经营单元\n（新增、编辑均需审批）', 3, 1, 'entity'],
    ['receipt', '往来款\n到款 → 领款（TB/LY/DLF）\n→ 往来付款', 4, 1, 'entity'],
    ['bidding', '招投标项目\n立项审批 → 编标 → 已投标', 5, 1, 'entity'],

    ['rules', '系统规则\n分配 / 超时释放 / 到期线索\n未中标线索 / 开标提醒', 0, 2, 'rule'],
    ['panorama', '客户全景 / 合同全景\n读取时汇总，不落库', 2, 2, 'state'],
    ['fee', '投标费用\n四类费用申请 / 转化 / 结转\n（细节见图 02）', 4, 2, 'entity'],
    ['doc', '标书制作 → 审核 → 定稿\n引用企业资信库 / 材料库', 5, 2, 'action'],

    ['workbench', '工作台\n审批中心（19类来源）\n+ 待办提醒', 0, 3, 'outer'],
    ['delivery', '交付项目\n按合同 / 经营单元归集', 2, 3, 'outer'],
    ['contract', '收入合同\n审批 → 归档 → 变更 / 顺延\n→ 作废 / 终止', 3, 3, 'entity'],
    ['result', '开标结果\n已中标 / 未中标\n已流标 / 已废标', 5, 3, 'state']
  ],
  edges: [
    ['crawler', 'clue', '审核有效'],
    ['clue', 'clueConv', '提交转化'],
    ['clueConv', 'opp', '通过：生成商机'],
    ['opp', 'oppConv', '提交'],
    ['oppConv', 'assign', '通过'],
    ['assign', 'bidding', '建立项目'],
    ['clue', 'sea', '超时释放', 'trigger'],
    ['customer', 'opp', '客户单位', 'write'],
    ['customer', 'bidding', '所属客户', 'write'],
    ['bidding', 'receipt', '领款须关联项目', 'write'],
    ['bidding', 'doc', '编标'],
    ['bidding', 'fee', '产生费用', 'money'],
    ['doc', 'result', '投标 → 开标'],
    ['result', 'contract', '中标后签订合同'],
    ['fee', 'contract', '履约保证金带入', 'write'],
    ['fee', 'delivery', '转项目成本', 'money'],
    ['contract', 'delivery', '生成交付项目'],
    ['customer', 'panorama', '汇总', 'write'],
    ['contract', 'panorama', '汇总', 'write'],
    ['result', 'clue', '未中标：生成线索', 'trigger'],
    ['contract', 'clue', '到期前 N 天：生成线索', 'trigger'],
    ['rules', 'clue', '自动分配负责人', 'trigger'],
    ['rules', 'workbench', '生成待办', 'trigger']
  ]
}
