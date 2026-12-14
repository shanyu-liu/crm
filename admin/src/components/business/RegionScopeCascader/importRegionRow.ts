/**
 * 按地区配置人员的系统配置页（招投标立项分配接收人、线索/商机分配查看范围）共用的导入单行解析：
 * 配置区域规整与校验、人员按工号或姓名唯一匹配已启用人员、地区占用判定。
 * 错误文案带导入模板里的实际列名：导入结果按列名把错误归到对应列，字段在编排里改名后仍能对上。
 */
import { CHINA_REGIONS, regionPathError } from '@/utils/constants/chinaRegion'
import type { ValidatedRow } from '@/composables/useExcelImport'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import {
  ambiguousPersonError,
  filterByPersonRef,
  parsePersonRef,
  personNameMismatch
} from '@/utils/importPerson'
import {
  checkImportRegion,
  type ImportRegionCheck,
  type RegionImportOccupancy
} from './importOverwrite'

/** 可导入的人员；status 为 0 表示已停用 */
export interface ImportPerson {
  id: number
  name: string
  /** 工号：同名人员按工号区分 */
  code?: string
  status?: number
}

/** 导入模板中的列名，用于拼错误文案 */
export interface ImportRowLabels {
  /** 配置区域列名 */
  region: string
  /** 人员列名：接收人 / 查看人 */
  person: string
}

/** 单行解析结果：人员 ID、本行地区及覆盖判定 */
export interface RegionPersonImportRow extends ImportRegionCheck {
  personId: number
  region: string[]
}

/** 一页的导入钩子，对应导入弹窗的 preload / enrich / before-submit / submit-row */
export interface RegionPersonImporter {
  loadFields: () => Promise<ImportFieldDef[]>
  preload: () => Promise<void>
  enrich: (payload: Record<string, unknown>, raw: ParsedRow) => string[]
  beforeSubmit: (rows: ValidatedRow[]) => Promise<void>
  submit: (payload: Record<string, unknown>) => Promise<unknown>
}

/**
 * 从导入字段中取配置区域列与人员列的实际列名
 * @param fields 导入字段
 * @param personProp 人员列的 prop，如 receiverName / viewerName
 * @param defaults 字段缺失时的默认列名
 * @returns 两列的列名
 */
export function importRowLabels(
  fields: ImportFieldDef[],
  personProp: string,
  defaults: ImportRowLabels
): ImportRowLabels {
  const labelOf = (prop: string): string | undefined =>
    fields.find((field) => field.prop === prop)?.label
  return {
    region: labelOf('regions') || defaults.region,
    person: labelOf(personProp) || defaults.person
  }
}

/**
 * 规整配置区域：直辖市没有下级城市，「北京市/北京市」按省级处理，与保存及业务区域匹配口径一致
 * @param regionPath 「省/市」或「省」拆分后的数组
 * @param regionLabel 配置区域列名
 * @returns [省] 或 [省, 市]
 */
export function normalizeImportRegion(regionPath: unknown, regionLabel: string): string[] {
  const path = (Array.isArray(regionPath) ? regionPath : [])
    .map((item) => String(item).trim())
    .filter(Boolean)
  if (!path.length) throw new Error(`${regionLabel}不能为空`)
  const province = CHINA_REGIONS.find((item) => item.value === path[0])
  const municipality =
    path.length === 2 && !!province && !province.children?.length && path[1] === path[0]
  const region = municipality ? [path[0]] : path
  const error = regionPathError(region)
  if (error) throw new Error(`${regionLabel}不合法：${error}`)
  return region
}

/**
 * 唯一匹配一名已启用人员：单元格可填工号、姓名（工号）或姓名，填了工号按工号认人
 * @param personName 人员写法
 * @param persons 人员列表
 * @param personLabel 人员列名
 * @returns 匹配到的人员
 */
export function matchActivePerson(
  personName: unknown,
  persons: ImportPerson[],
  personLabel: string
): ImportPerson {
  const ref = parsePersonRef(personName)
  if (!ref.text) throw new Error(`${personLabel}不能为空`)
  const named = filterByPersonRef(ref, persons)
  if (!named.length) throw new Error(`${personLabel}「${ref.text}」不存在`)
  // 工号唯一命中时先核对姓名：工号抄错比人员已停用更根本，先提示
  const codeMismatch = named.length === 1 ? personNameMismatch(ref, named[0], personLabel) : ''
  if (codeMismatch) throw new Error(codeMismatch)
  const active = named.filter((user) => user.status !== 0)
  if (!active.length) throw new Error(`${personLabel}「${ref.text}」已停用`)
  // 只填姓名且同名的已启用人员有多人时提示改填工号，不按姓名猜人
  if (active.length > 1) throw new Error(ambiguousPersonError(ref, personLabel))
  const mismatch = personNameMismatch(ref, active[0], personLabel)
  if (mismatch) throw new Error(mismatch)
  return active[0]
}

/**
 * 解析一行导入数据：先校验配置区域，再匹配人员，最后判定地区占用
 * @param personName 人员写法（工号、姓名（工号）或姓名），须唯一匹配一名已启用人员
 * @param regionPath 配置区域：「省/市」或「省」拆分后的数组
 * @param persons 人员列表
 * @param occupied 导入占用：existing 为系统已有配置，seen 为文件前面已解析的行；解析成功后写入 seen
 * @param labels 导入模板中配置区域与人员的列名
 * @returns 人员 ID、本行地区及覆盖判定
 */
export function resolveRegionPersonImportRow(
  personName: unknown,
  regionPath: unknown,
  persons: ImportPerson[],
  occupied: RegionImportOccupancy,
  labels: ImportRowLabels
): RegionPersonImportRow {
  const region = normalizeImportRegion(regionPath, labels.region)
  const person = matchActivePerson(personName, persons, labels.person)
  // 地区已有配置不在此报错：记下原人员，提交前统一弹窗确认是否覆盖
  const check = checkImportRegion(region, person, occupied, labels.region)
  return { personId: person.id, region, ...check }
}
