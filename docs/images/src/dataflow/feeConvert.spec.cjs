/** 四类费用的转化与去向：上半部分用矩阵说明「谁能转成什么」，下半部分只画转出之后的去向 */
const Y = ['可以', 'yes']
const WIN = ['须项目中标', 'cond']
const NO = ['不可', 'none']
const SELF = ['—', 'none']
const TERM = ['审批通过后、出款前', 'cond']

const COLS = ['转招标代理费', '转履约保证金', '转项目成本', '经营费用报销', '申请还款', '终止支付']
const ROWS = [
  ['bond', '投标保证金', [Y, Y, NO, NO, Y, TERM]],
  ['doc', '招标文件费', [WIN, NO, WIN, ['可以（不限投标结果）', 'yes'], Y, TERM]],
  ['agency', '招标代理费', [SELF, NO, Y, NO, Y, TERM]],
  ['perf', '履约保证金', [NO, SELF, Y, NO, Y, TERM]]
]

const matrix = [['h0', '费用类型 \\ 去向', 0, 0, 'header']]
COLS.forEach((name, i) => matrix.push([`h${i + 1}`, name, i + 1, 0, 'header']))
ROWS.forEach(([key, name, cells], r) => {
  matrix.push([`${key}_name`, name, 0, r + 1, 'entity'])
  cells.forEach(([text, kind], c) => matrix.push([`${key}_${c}`, text, c + 1, r + 1, kind]))
})

module.exports = {
  title: '四类投标费用的转化与去向：谁能转成什么、需要什么条件',
  subtitle:
    '前提：费用申请审批通过且出款成功（终止支付除外）。每次转化 / 结转 / 报销 / 还款都要审批，金额不超过「未确认金额 − 确认流程中金额」，审批通过后冲减未确认金额。',
  kindLabels: { yes: '可以', cond: '有条件', none: '不可', entity: '费用 / 单据' },
  gapY: 44,
  lanes: [
    ['转化规则', 0, 4],
    ['转出之后', 5, 6, '#fbfaf6']
  ],
  nodes: [
    ...matrix,
    ['conv', '费用转化\n拆出一笔目标类型的新费用', 0, 5, 'action'],
    ['newFee', '新费用（代理费 / 履约金）\n出款状态：无需出款', 1, 5, 'entity'],
    ['toCost', '转项目成本\n选择项目类型 + 交付项目', 3, 5, 'action'],
    ['other', '其他支出\n支撑型 / 紧密型（公司承担）\n不占现金流额度', 4, 5, 'rule'],
    ['reimb', '经营费用报销\n报销类型：日常 / 公摊', 0, 6, 'action'],
    ['subj', '预算科目\n投标费用 / 业务招待 / 差旅\n办公 / 其他经营费用', 1, 6, 'rule'],
    ['general', '通用结算支出\n支撑型（客户承担）/ 自营型\n紧密型（下游承担）', 4, 6, 'rule'],
    ['delivery', '交付项目成本\n通用结算占用现金流额度\n（交付项目金额 30%）', 5, 6, 'outer']
  ],
  edges: [
    ['conv', 'newFee', '审批通过后生效', 'money'],
    ['newFee', 'toCost', '可继续转成本 / 还款', 'money'],
    ['toCost', 'other', '公司承担'],
    ['toCost', 'general', '客户 / 下游承担、自营'],
    ['other', 'delivery', '', 'money'],
    ['general', 'delivery', '', 'money'],
    ['reimb', 'subj', '填写']
  ]
}
