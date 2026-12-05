/**
 * 业务编号生成器
 *
 * 全系统统一编号格式：`前缀-年月-4位流水-1位校验位`，例如 `HT-202608-0042-7`。
 * 例外：主键来自外部系统的实体（如合同主体 id 为 7 位 501xxxx），流水段按主键实际长度展开，
 * 不做截断——截断到固定 4 位会在主键跨万位时产生重复编号，正确性优先于位数整齐。
 * 数字主键 id 仍是内部唯一标识（详情跳转、外键关联沿用），业务编号只承担对外展示与检索。
 *
 * 编号由 (前缀, id, 创建时间) 纯函数派生：同一条记录任何时候算出的编号都一致，
 * 因此无需给数万条 mock 种子逐条硬编码编号，也不会因重新加载而漂移。
 */

/** 各业务实体的编号前缀（取业务名拼音首字母，全局不可重复） */
export const BIZ_CODE_PREFIX = {
  contract: 'HT',
  customer: 'KH',
  opportunity: 'SJ',
  clue: 'XS',
  bidding: 'ZB',
  visit: 'BF',
  fee: 'FY',
  material: 'CL',
  credit: 'XY',
  archive: 'DA',
  subject: 'ZT',
  blankDraft: 'WQ',
  role: 'JS',
  crawlerPlatform: 'PT',
  // 人员与组织：原本只有裸数字主键，为「关联名称必须配套编号」补设
  // 用户工号与账号 username 并存不冗余：username 是登录凭据（可改），工号是对外标识（不可改）
  user: 'GH',
  department: 'BM',
  // 甲方经营单元：客户下级分公司/部门，与我方 department（BM）分属两套组织体系故独立前缀
  businessUnit: 'JY'
} as const

export type BizCodeType = keyof typeof BIZ_CODE_PREFIX

/** 流水号最小位数：不足补零，超出（外部主键/流水破万）时自然进位，不做截断 */
const SEQ_LENGTH = 4

/**
 * 计算校验位：对「前缀字母序号 + 年月 + 流水」整体做 Luhn 变体取模，得到 0-9 单字符。
 * 前缀参与运算，保证不同实体的同序号编号校验位不同，避免跨模块误认。
 */
function calcCheckDigit(payload: string): string {
  const digits = payload
    .split('')
    .map((char) => {
      if (char >= '0' && char <= '9') return Number(char)
      // 字母折算为 1-26，使前缀差异体现在校验和里
      const alphaIndex = char.toUpperCase().charCodeAt(0) - 64
      return alphaIndex > 0 && alphaIndex <= 26 ? alphaIndex : 0
    })
    .reverse()

  const sum = digits.reduce((acc, digit, index) => {
    // 奇数位（从右起第 2、4、6…位）加倍，超过 9 减 9，与 Luhn 一致
    if (index % 2 === 0) return acc + digit
    const doubled = digit * 2
    return acc + (doubled > 9 ? doubled - 9 : doubled)
  }, 0)

  return String((10 - (sum % 10)) % 10)
}

/**
 * 从时间字符串取 YYYYMM，取不到时回落到当前年月，保证编号段位永远完整。
 * 兼容两种来源：种子数据的 `2026-08-24 09:00:00`，以及
 * `toLocaleString('zh-CN')` 产出的 `2026/8/24 10:30:00`（月份不补零）。
 *
 * 月份越界（13/0/99 等脏数据）与格式不匹配同样回落当前年月：正则只保证「是数字」，
 * 不校验范围时会产出 `202613`、`202600` 这种不存在的年月，编号看着合法却无法按月检索。
 *
 * 注意回落的代价：createTime 缺失时编号会随「当前月份」漂移，同一条记录跨月加载算出的
 * 编号不同，与本文件头部承诺的「任何时候算出的编号一致」相悖。所以给新实体接 stampBizCode
 * 时必须确认 timeField 指向真实存在的时间字段（材料模块用 uploadTime 就是这么来的）。
 */
function resolveYearMonth(createTime?: string | null): string {
  const matched = /^(\d{4})[-/](\d{1,2})/.exec(String(createTime ?? '').trim())
  if (matched) {
    const month = Number(matched[2])
    if (month >= 1 && month <= 12) return `${matched[1]}${String(month).padStart(2, '0')}`
  }
  const now = new Date()
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
}

/**
 * 生成业务编号
 * @param type 业务实体类型，决定编号前缀
 * @param id 记录主键，作为月内流水号来源
 * @param createTime 创建时间（`YYYY-MM-DD ...`），提供编号中的年月段
 * @returns 形如 `HT-202608-0042-7` 的业务编号
 */
export function buildBizCode(type: BizCodeType, id: number, createTime?: string | null): string {
  const prefix = BIZ_CODE_PREFIX[type]
  const yearMonth = resolveYearMonth(createTime)
  const seq = String(Math.abs(Number(id) || 0)).padStart(SEQ_LENGTH, '0')
  return `${prefix}-${yearMonth}-${seq}-${calcCheckDigit(`${prefix}${yearMonth}${seq}`)}`
}

/** 关联实体的展示要素：名称与编号均为创建时留存的快照，编号缺失时退回主键 */
type RefEntity = {
  /** 关联实体主键，为空视为无关联 */
  id?: number | null
  /** 关联实体业务编号快照 */
  code?: string | null
  /** 关联实体名称快照 */
  name?: string | null
}

/**
 * 拼接关联实体的展示文本，供列表列与详情共用
 *
 * 有名称时输出 `名称（编号）`，无名称时输出 `类型名 编号`。
 * 编号快照缺失（上游记录已删除等）时回落 `#主键`，保证该条仍可辨识而非显示空白。
 * @param entity 关联实体的主键/编号/名称快照
 * @param typeLabel 无名称时用于兜底的类型名，如「合同」「项目」
 * @param placeholder 无关联时的占位符
 */
export function formatRefLabel(entity: RefEntity, typeLabel: string, placeholder = '-'): string {
  if (!entity?.id) return placeholder
  const ref = entity.code || `#${entity.id}`
  return entity.name ? `${entity.name}（${ref}）` : `${typeLabel} ${ref}`
}
