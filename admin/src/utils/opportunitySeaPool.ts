/**
 * 商机公海与超时退回共用的状态范围（D59）：待跟进(1)、跟进中(2)、谈判中(3)
 * 转招投标(4)、已赢单(5)、已输单(6)、已终止(7)、作废(8)既不超时退回，也不进公海。
 * mock 服务端公海判定、超时退回判定与前端详情公海锁定共用本常量，不各写一份
 */
export const OPPORTUNITY_SEA_POOL_STAGES: readonly number[] = [1, 2, 3]

/**
 * 商机状态是否在公海 / 超时退回范围内
 * @param stage 商机状态
 * @returns 是否为待跟进、跟进中或谈判中
 */
export function isOpportunitySeaPoolStage(stage: unknown): boolean {
  return OPPORTUNITY_SEA_POOL_STAGES.includes(Number(stage))
}
