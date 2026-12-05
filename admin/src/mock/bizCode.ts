/**
 * Mock 种子业务编号补齐
 *
 * 演示数据的编号不逐条硬编码，而在模块加载时按 (实体类型, id, createTime) 一次性派生补齐。
 * 好处：种子字面量保持精简、编号规则改动只需改一处、新增记录走同一函数不会产出异格式编号。
 */
import { buildBizCode, type BizCodeType } from '@/utils/businessCode'

type CodedRecord = { id: number; [key: string]: unknown }

type StampOptions = {
  /** 为 true 时覆盖已有编号（用于把历史短编号统一升级为新格式） */
  force?: boolean
  /** 取年月的时间字段名，默认 createTime；材料等模块用 uploadTime */
  timeField?: string
  /**
   * 编号写入的属性名，默认 code。
   * 字段编码全局唯一后，材料、合同、部门等实体的编号属性改为 materialCode / contractCode 等，由调用处指定
   */
  codeField?: string
}

/**
 * 给种子数组就地补齐业务编号字段
 * @param list 种子数组（原地改写，返回同一引用便于链式声明）
 * @param type 业务实体类型
 * @param options 覆盖策略、时间字段名与编号属性名
 */
export function stampBizCode<T extends CodedRecord>(
  list: T[],
  type: BizCodeType,
  options: StampOptions = {}
): T[] {
  const { force = true, timeField = 'createTime', codeField = 'code' } = options
  list.forEach((item) => {
    const rec = item as Record<string, unknown>
    if (force || !rec[codeField])
      rec[codeField] = buildBizCode(type, item.id, item[timeField] as string | null | undefined)
  })
  return list
}

/**
 * 生成单条新记录的业务编号，供各模块 add 端点使用
 * @param type 业务实体类型
 * @param id 新记录的主键
 * @param createTime 新记录的创建时间
 */
export function nextBizCode(type: BizCodeType, id: number, createTime?: string | null): string {
  return buildBizCode(type, id, createTime)
}

/**
 * 业务编号模糊匹配，供各模块列表筛选统一使用
 * 编号前缀恒为大写字母（如 HT-202608-0042-7），用户手输小写或粘贴带首尾空格时不应搜不到，
 * 故两侧统一归一化为大写并去除关键字首尾空格。
 * @param code 记录上的业务编号（可能为空）
 * @param keyword 用户输入的筛选关键字
 */
export function matchBizCode(code: string | null | undefined, keyword: string): boolean {
  const kw = String(keyword ?? '')
    .trim()
    .toUpperCase()
  if (!kw) return true
  return String(code ?? '')
    .toUpperCase()
    .includes(kw)
}
