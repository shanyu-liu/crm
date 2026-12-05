/** 招投标：立项审批、编标多轮审核与锁定、开标结果、质疑复盘与下游 */
module.exports = {
  title: '招投标：立项审批 → 编标与多轮审核 → 定稿锁定 → 投标 → 开标结果 → 合同 / 未中标线索',
  subtitle:
    '立项审批通过前投标状态停在「待审核」，只能作废。「已中标 / 未中标 / 已流标 / 已废标」只能通过登记开标结果写入，不能手动调整。一个项目可以有多份标书（商务卷 / 技术卷），锁定按标书计。文件、标书、结果、竞对、质疑、复盘都不提供删除，一律走作废审批。',
  lanes: [
    ['立项', 0, 1],
    ['编标与审核', 2, 3, '#fbfaf6'],
    ['开标与下游', 4, 5]
  ],
  nodes: [
    ['oppConv', '商机转招投标\n审批通过', 0, 0, 'outer'],
    ['assign', '立项分配\n指定投标负责人（可批量）', 1, 0, 'action'],
    ['pending', '招投标待立项\n负责人建项目', 2, 0, 'action'],
    ['draftP', '项目状态：待提交\n投标状态：待审核\n可反复编辑', 3, 0, 'state'],
    ['initAppr', '立项审批（两节点串行）\n部门负责人 → 分管领导\n审批中锁定基本信息', 4, 0, 'approval'],
    ['approved', '立项审批通过\n投标状态：已立项', 5, 0, 'state'],
    ['fee', '投标费用\n（见 02 / 03 页）', 6, 0, 'outer'],

    ['quick', '快捷创建\n跳过审批：审批通过 + 已中标', 1, 1, 'action'],
    ['renew', '续标认定规则\n原合同到期到本次立项\n超出窗口月数时提示', 2, 1, 'rule'],
    ['initReject', '已驳回\n修改后重新提交\n（新开申请单，旧单留痕）', 4, 1, 'state'],
    ['cost', '成本测算审批（按文件版本）\n商务负责人 → 分管副总', 5, 1, 'approval'],
    ['remind', '开标提醒规则\n开标前 N 天派给负责人\n改时间 / 负责人自动重派', 6, 1, 'rule'],

    ['credit', '企业资信库\n基础 / 财务 / 社保 / 证照\n人员证书 / 业绩合同', 0, 2, 'entity'],
    ['material', '标书材料库\n按分类树归档\n全员可预览下载', 1, 2, 'entity'],
    ['making', '标书制作\n待制作 → 制作中 → 制作完成', 2, 2, 'action'],
    ['submitReview', '提交审核\n新建一轮审核（V1、V2…）', 3, 2, 'action'],
    ['review', '标书审核（多节点串行）\n通过须填两项校验结果', 4, 2, 'approval'],
    ['final', '末节点通过：定稿\n审核人决定是否锁定', 5, 2, 'state'],
    ['unlock', '解锁（须填原因）\n锁定时不可重新发起审核', 6, 2, 'action'],

    ['borrow', '证照借阅审批\n借出前可预览，只限下载', 0, 3, 'approval'],
    ['matAudit', '材料上传审核\n全员可上传，通过才入库', 1, 3, 'approval'],
    ['reviewReject', '驳回 / 撤回\n修改后重新提交', 4, 3, 'state'],
    ['bid', '投标状态：已投标\n之后不能再手动调整', 5, 3, 'state'],

    ['voidA', '子记录作废审批\n文件 / 标书 / 结果 / 竞对\n质疑 / 复盘', 0, 4, 'approval'],
    ['projVoid', '项目作废\n不可再编辑\n可恢复到作废前状态', 1, 4, 'state'],
    ['status', '投标状态由结果派生\n任一中标 → 已中标（金额求和）\n否则 未中标 / 流标 / 废标', 4, 4, 'state'],
    ['result', '登记开标结果（可多条）\n中标 / 未中标须传汇总文件', 5, 4, 'action'],
    ['challenge', '开标质疑\n质疑内容 + 回复', 6, 4, 'action'],

    ['lossClue', '未中标线索\n同一项目只生成一次', 1, 5, 'outer'],
    ['lossRule', '未中标线索规则\n启用且在项目结束前 N 天内', 2, 5, 'rule'],
    ['contract', '收入合同\n关联中标项目', 3, 5, 'outer'],
    ['attr', '未中标归因\n可编辑重提', 4, 5, 'action'],
    ['retro', '投标复盘', 6, 5, 'action']
  ],
  edges: [
    ['oppConv', 'assign', ''],
    ['assign', 'pending', '派给负责人'],
    ['pending', 'draftP', '新建保存'],
    ['renew', 'pending', '立项时提示', 'trigger'],
    ['draftP', 'initAppr', '提交'],
    ['initAppr', 'approved', '两节点通过'],
    ['initAppr', 'initReject', '任一节点驳回'],
    ['initReject', 'draftP', '修改重提'],
    ['quick', 'approved', '跳过审批'],
    ['approved', 'fee', '产生费用', 'money'],
    ['approved', 'cost', '上传测算文件'],
    ['approved', 'remind', '开标时间', 'trigger'],
    ['approved', 'making', '编标'],
    ['approved', 'projVoid', '作废'],

    ['credit', 'borrow', '借阅'],
    ['matAudit', 'material', '通过入库'],
    ['credit', 'making', '引用资信', 'write'],
    ['material', 'making', '引用材料', 'write'],
    ['making', 'submitReview', '制作完成'],
    ['submitReview', 'review', ''],
    ['review', 'final', '末节点通过'],
    ['review', 'reviewReject', '驳回'],
    ['reviewReject', 'making', '修改'],
    ['final', 'unlock', '解锁'],
    ['unlock', 'submitReview', '重新发起'],
    ['final', 'bid', '投标'],
    ['making', 'voidA', '作废子记录'],

    ['bid', 'result', '开标后登记'],
    ['result', 'status', ''],
    ['result', 'challenge', '质疑'],
    ['result', 'retro', '复盘'],
    ['status', 'contract', '已中标'],
    ['status', 'attr', '未中标'],
    ['attr', 'lossRule', '提交归因', 'trigger'],
    ['lossRule', 'lossClue', '生成', 'trigger']
  ]
}
