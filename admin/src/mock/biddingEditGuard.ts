// @ts-nocheck
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
/**
 * 作废项目写入守卫（叶子模块，刻意零依赖）
 *
 * 为什么不直接从 bidding.ts 导出守卫函数：
 * biddingReview.ts 原本不依赖 bidding.ts，加这条 import 会反转 ESM 求值顺序，
 * 让 contract.ts 的顶层 backfill（读 getBiddingNameByIdMock）early 于 mockBiddings 初始化，
 * 整个 mock 注册链撞 TDZ 全线 500。本模块无任何 import，永远最先求值，
 * 由 bidding.ts 在种子就绪后回填状态查询函数，消费方只依赖本模块。
 */

/**
 * 演示用作废项目 id 集合：bidding.ts 在归一化阶段把它们统一置 voided=true。
 * 放在叶子模块，供其它种子模块在加载期就能避开作废项目（此时状态查询函数尚未注册）。
 * 选型约束：避开被合同 biddingId 回指、被线索 sourceRefId 溯源、以及已合并(stage=6)的项目
 */
export const VOID_BIDDING_IDS = [1, 2, 7, 10, 13, 25]

/** 项目状态查询函数：按 id 返回 { voided, bidResult }，由 bidding.ts 在模块底部注册 */
let stateResolver = null

/**
 * 断言招投标项目可编辑：项目一旦作废即归档只读，任何附属信息都不许再改
 * 前端已隐藏入口，这里兜底旁路请求；查不到项目不在本守卫职责内，各写入函数自报「不存在」
 * @param {number} id 招投标项目 id
 * @param {{ skipDataAccess?: boolean }} [options] skipDataAccess：调用方已按 D81 豁免身份放行数据范围
 */
export function assertBiddingEditable(id, options = {}) {
  // 注册前（种子构建阶段）一律放行：此时没有用户写入，只有种子自身在铺数据
  if (id == null || !stateResolver) return
  // 附属写入口都复用此守卫，确保负责人范围同时约束主表与关联数据；
  // 仅质疑审核人 / 措施负责人登记本人记录时由调用方跳过范围校验，作废拦截照旧
  if (ownerResolver && !options.skipDataAccess) assertBiddingDataAccess(id)
  if (stateResolver(Number(id))?.voided) {
    throw new Error('项目已作废，不可编辑任何信息')
  }
}

/**
 * 注册项目状态查询函数（供 bidding.ts 在种子数据就绪后调用）
 * @param {(id: number) => { voided: boolean, bidResult: string } | undefined} resolver
 */
export function registerBiddingStateResolver(resolver) {
  stateResolver = resolver
}

/**
 * 查询招投标项目的作废标记与投标结果；注册前或查不到返回 undefined
 * @param {number} id 招投标项目 id
 */
export function getBiddingState(id) {
  if (id == null || !stateResolver) return undefined
  return stateResolver(Number(id))
}

/** 项目状态查询是否已注册：未注册即种子构建阶段，调用方据此区分「尚未就绪」与「项目不存在」 */
export function isBiddingStateReady() {
  return stateResolver != null
}

/** 立项审批在途查询函数：返回在途的项目状态（已提交/审批中），不在途返回空，由 bidding.ts 注册 */
let initLockResolver = null

/**
 * 注册立项审批在途查询函数（供 bidding.ts 在种子就绪后调用）
 * @param {(id: number) => string | null} resolver 按 id 返回在途的项目状态，不在途返回空
 */
export function registerBiddingInitLockResolver(resolver) {
  initLockResolver = resolver
}

/**
 * 断言招投标项目可写入附属信息：未作废，且不在立项审批在途（已提交/审批中）
 * 竞对、招标文件、标书制作、子记录作废申请与审批等写入接口统一调用本守卫，
 * 审批人看到的必须是提交时那份项目，审批完成前不许往项目上挂新内容
 * @param {number} id 招投标项目 id
 * @param {{ skipDataAccess?: boolean }} [options] 透传给 assertBiddingEditable
 */
export function assertBiddingWritable(id, options = {}) {
  assertBiddingEditable(id, options)
  if (id == null || !initLockResolver) return
  const locked = initLockResolver(Number(id))
  if (locked) throw new Error(`项目立项审批${locked}，审批完成前不可写入项目信息`)
}

/** 项目投标负责人查询函数，由 bidding.ts 在模块底部注册 */
let ownerResolver = null

/**
 * 注册项目投标负责人查询函数（供 bidding.ts 在种子数据就绪后调用）
 * @param {(id: number) => { id: number | null, name: string } | undefined} resolver
 */
export function registerBiddingOwnerResolver(resolver) {
  ownerResolver = resolver
}

/**
 * 查询招投标项目投标负责人 { id, name }；注册前或查不到返回 null
 * @param {number} id 招投标项目 id
 */
export function getBiddingOwner(id) {
  if (id == null || !ownerResolver) return null
  return ownerResolver(Number(id)) || null
}

/** 附属业务记录继承项目负责人的数据范围。 */
export function canAccessBiddingData(id) {
  const owner = getBiddingOwner(id)
  return !!owner && currentUserCanAccessData(owner.id)
}

export function assertBiddingDataAccess(id, label = '招投标项目') {
  const owner = getBiddingOwner(id)
  assertCurrentUserCanAccessData(owner?.id, label)
}

/** 当前用户是否项目的质疑审核人 / 改进措施负责人，由 biddingReview.ts 注册（避免 bidding.ts 反向 import） */
let handlerResolver = null

/**
 * 注册 D81 豁免身份判断函数（供 biddingReview.ts 调用）
 * @param {(id: number) => boolean} resolver 按项目 id 返回当前用户是否该项目任一质疑审核人或措施负责人
 */
export function registerBiddingHandlerResolver(resolver) {
  handlerResolver = resolver
}

/**
 * 当前用户是否该项目任一质疑的审核人或任一改进措施的负责人（不限状态）；注册前返回 false
 * @param {number} id 招投标项目 id
 */
export function isBiddingHandler(id) {
  if (id == null || !handlerResolver) return false
  return !!handlerResolver(Number(id))
}
