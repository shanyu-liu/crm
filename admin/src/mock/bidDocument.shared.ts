// @ts-nocheck
/**
 * 标书制作 / 标书审核 的共享读取工具
 *
 * 只依赖种子数据模块（零依赖叶子），不反向 import 任何 handler 模块：
 * 本项目在 mock 的 ESM 求值顺序上翻过车（见 crm-mock-reverse-import-tdz），
 * 依赖方向固定为 barrel → handler → shared → seed，全链单向
 */

import { mockDocReviews } from './data/bidDocument.seed'

/** 统一分页返回体：{ list, pagination: { page, pageSize, total } } */
export function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/**
 * 取某份标书最新一轮审核记录（按审核版本降序，同版本取 id 大者）
 * 显式排序而非取数组首尾，故不依赖种子的书写顺序
 * @param {number} makingId 标书制作记录 id
 */
export function latestReviewOf(makingId) {
  if (!makingId) return null
  const rounds = mockDocReviews.filter((r) => r.makingId === Number(makingId))
  if (!rounds.length) return null
  return rounds.sort(
    (a, b) => (b.reviewVersion ?? 0) - (a.reviewVersion ?? 0) || (b.id ?? 0) - (a.id ?? 0)
  )[0]
}

/**
 * 标书不可作废的原因（返回空串表示可申请作废）
 *
 * 标书管理不提供删除，统一走作废审批（见 bidding.ts VOID_TARGETS.making）；
 * 已通过的标书是投标依据，在途轮次作废会让审核人手上的待办指向一份已作废的标书。
 *
 * 前两条禁令按「该标书全部审核轮次」判，不只看最新一轮：已通过的标书可以再被重新发起审核
 * （见 resubmitReviewMock），此时最新一轮是在途态，只看最新一轮会让「历史上通过过」的
 * 标书重新变成可作废——定稿依据就被作废掉了。
 *
 * 判定顺序是「永久禁令 → 临时禁令」：已有通过轮次不可作废，
 * 在途只是暂时的（本轮出结论后就可能可作废）。顺序反了会让历史通过过、当前又在重审的
 * 标书提示「正在审核中」，用户等到本轮出结论了却发现仍作废不了。
 *
 * @param {number} makingId 标书制作记录 id
 */
export function voidBlockReasonOf(makingId) {
  // 与 latestReviewOf 的边界行为对齐：没有 makingId 就没有轮次可判，不进入 filter
  if (!makingId) return ''
  const rounds = mockDocReviews.filter((r) => r.makingId === Number(makingId))
  // 措辞点明「已有通过的轮次」而非「审核已通过」：通过后可重新发起，此时最新一轮是在途态，
  // 卡片上显示的是「待审核」，说成「审核已通过」会和旁边的状态标签直接冲突
  if (rounds.some((r) => r.reviewStatus === '已通过')) {
    return '该标书已有通过的审核轮次，不可作废'
  }
  // 在途轮次禁作废：审核人正在审的标书被作废，待办里那条「待我审核」就指向一份作废标书。
  // 同一标书不会有两个在途轮次（提交与重新发起都拦在途），
  // 故 some 与判最新一轮等价，写成 some 与上面两条保持同一形态。
  //
  // 两种在途态给不同提示，因为出路不同：「待审核」无人处理过，申请人自己撤回即可作废；
  // 「审核中」已有节点作出结论，withdrawReviewMock 会拒（不能抹掉审核人已留痕的意见），
  // 只能等整轮出结论。统一写成「请先撤回」会把用户指向一个按下去必然报错的动作
  if (rounds.some((r) => r.reviewStatus === '待审核')) {
    return '该标书已提交审核，不可作废；如需作废请先在标书审核中撤回'
  }
  if (rounds.some((r) => r.reviewStatus === '审核中')) {
    return '该标书正在审核中且已有节点作出结论，不可作废也不可撤回，请等待本轮审核出结论'
  }
  return ''
}
