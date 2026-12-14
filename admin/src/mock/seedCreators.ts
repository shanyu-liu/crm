// 演示种子创建人（D88）：取人员档案中姓名唯一、状态启用的业务人员，按种子序号轮流分配，
// 使各配置页「按创建人筛选」可演示。改名单前须确认姓名在 organization.ts 档案中唯一且启用

/** 演示种子创建人姓名（档案编号 206 / 208 / 211） */
export const SEED_CREATOR_NAMES = ['王建国', '李慧敏', '陈杰'] as const

/**
 * 按种子序号轮流取创建人姓名
 * @param index 种子序号（从 0 起）
 * @returns 创建人姓名
 */
export function seedCreatorName(index: number): string {
  return SEED_CREATOR_NAMES[index % SEED_CREATOR_NAMES.length]
}
