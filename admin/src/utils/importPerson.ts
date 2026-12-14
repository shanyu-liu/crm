/**
 * 批量导入中的人员认定：单元格支持「工号」「姓名（工号）」「姓名」三种写法。
 * 填了工号按工号精确认人（同时填了姓名的，姓名须与档案一致）；只填姓名时按姓名匹配，
 * 同名多人时报错并提示改填工号——公司内同名很常见，工号是区分人员的唯一依据，不按姓名猜人。
 */

/** 人员档案工号：GH-年月-流水-校验位，流水按主键长度自然进位，不限 4 位 */
const USER_CODE = /^GH-\d{6}-\d{4,}-\d$/i
/** 「姓名（工号）」写法：半角/全角括号都认；姓名可省略，只填「（工号）」时按工号认人 */
const NAME_WITH_CODE = /^(.*?)\s*[(（]\s*(GH-\d{6}-\d{4,}-\d)\s*[)）]$/i

/** 导入可匹配的人员候选 */
export interface ImportPersonCandidate {
  id: number
  name: string
  /** 工号 */
  code?: string
}

/** 单元格里人员写法的拆解结果 */
export interface PersonRef {
  /** 原文（去首尾空白），用于错误提示 */
  text: string
  /** 姓名；只填工号时为空 */
  name: string
  /** 工号（统一大写）；只填姓名时为空 */
  code: string
}

/**
 * 拆解单元格里的人员写法
 * @param value 单元格内容：工号、姓名（工号）或姓名
 * @returns 姓名与工号
 */
export function parsePersonRef(value: unknown): PersonRef {
  const text = String(value ?? '').trim()
  if (USER_CODE.test(text)) return { text, name: '', code: text.toUpperCase() }
  const matched = NAME_WITH_CODE.exec(text)
  if (matched) return { text, name: matched[1].trim(), code: matched[2].toUpperCase() }
  return { text, name: text, code: '' }
}

/**
 * 收集若干人员写法中的姓名与工号，供批量反查接口按姓名、工号分别查询
 * @param values 单元格内容（已按分隔符拆成单人）
 * @returns 去重后的姓名与工号
 */
export function collectPersonRefs(values: unknown[]): { names: string[]; codes: string[] } {
  const refs = values.map(parsePersonRef).filter((ref) => ref.text)
  return {
    names: [...new Set(refs.filter((ref) => !ref.code).map((ref) => ref.name))],
    codes: [...new Set(refs.filter((ref) => ref.code).map((ref) => ref.code))]
  }
}

/**
 * 按写法筛出候选：填了工号按工号，否则按姓名
 * @param ref 人员写法
 * @param candidates 人员候选
 * @returns 命中的候选（只填姓名且同名时为多条）
 */
export function filterByPersonRef<T extends ImportPersonCandidate>(
  ref: PersonRef,
  candidates: T[]
): T[] {
  if (ref.code) return candidates.filter((person) => (person.code || '').toUpperCase() === ref.code)
  return candidates.filter((person) => person.name === ref.name)
}

/**
 * 多条命中时的报错文案
 * @param ref 人员写法
 * @param label 列名
 */
export function ambiguousPersonError(ref: PersonRef, label: string): string {
  if (ref.code) return `${label}「${ref.text}」工号重复，请核对人员档案`
  return `${label}「${ref.name}」存在同名人员，请改填「姓名（工号）」或工号`
}

/**
 * 工号与姓名同时填写时，姓名须与档案一致，防止工号抄错认到别人
 * @param ref 人员写法
 * @param person 按工号命中的人员
 * @param label 列名
 * @returns 不一致时的报错文案，一致时为空串
 */
export function personNameMismatch(
  ref: PersonRef,
  person: ImportPersonCandidate,
  label: string
): string {
  if (!ref.code || !ref.name || ref.name === person.name) return ''
  return `${label}「${ref.text}」的姓名与工号不一致，工号 ${ref.code} 对应「${person.name}」`
}

/**
 * 认定唯一一名人员，认不出时抛错
 * @param value 单元格内容：工号、姓名（工号）或姓名
 * @param candidates 人员候选（调用方已按启用状态等口径过滤）
 * @param label 列名
 * @param notFound 查无此人时接在「列名「原文」」后的说明
 * @returns 命中的人员
 */
export function resolvePersonRef<T extends ImportPersonCandidate>(
  value: unknown,
  candidates: T[],
  label: string,
  notFound = '在系统中不存在'
): T {
  const ref = parsePersonRef(value)
  if (!ref.text) throw new Error(`${label}不能为空`)
  const hit = filterByPersonRef(ref, candidates)
  if (!hit.length) throw new Error(`${label}「${ref.text}」${notFound}`)
  if (hit.length > 1) throw new Error(ambiguousPersonError(ref, label))
  const mismatch = personNameMismatch(ref, hit[0], label)
  if (mismatch) throw new Error(mismatch)
  return hit[0]
}

/**
 * 选人下拉的选项显示名：写成「姓名（工号）」，无工号时只显示姓名；下拉按显示名搜索，故姓名、工号都能搜到
 * @param person 人员（姓名与工号）
 * @returns 选项显示名
 */
export function personOptionLabel(person: { name: string; code?: string }): string {
  return person.code ? `${person.name}（${person.code}）` : person.name
}
