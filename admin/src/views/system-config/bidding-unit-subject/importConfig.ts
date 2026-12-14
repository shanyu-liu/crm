/**
 * 投标单位主体批量导入配置：配置驱动字段（跟随「投标单位主体信息」编排，3.5.8.5-6）+ 提交
 * 字段结构/顺序/必填/长度校验由 subject_basic 编排派生；投标主体名称由用户直接填写，编号由系统生成。
 * 启用状态为枚举，选项与名称列改写由覆盖表注入（与合同主体同构）。
 */
import { addBiddingUnitSubject, type BiddingUnitSubject } from '@/api/biddingUnitSubject'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import { fetchImportFields, type ImportOverrideMap } from '@/components/DynamicForm/importFields'

// 启用状态枚举（导入按中文文案填写，校验阶段转成 1/0）
const STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 }
]

/**
 * 投标单位主体导入字段覆盖表（key=数据键 fieldKey，即记录属性名）
 * - subjectName：行间查重 + 填写说明
 * - status：枚举选项 + 名称列改写为 statusText，enrich 写回 status
 */
const BIDDING_UNIT_SUBJECT_IMPORT_OVERRIDES: ImportOverrideMap = {
  subjectName: { unique: true, width: 24, hint: '手工填写投标主体名称' },
  dataCode: { width: 24 },
  status: {
    prop: 'statusText',
    label: '启用状态',
    type: 'enum',
    options: STATUS_OPTIONS,
    width: 12
  },
  financeCode: { width: 16 },
  remark: { width: 30 },
  extAttr: { width: 16 }
}

/**
 * 拉取投标单位主体导入字段（配置驱动）：从「投标单位主体信息」编排派生，叠加覆盖表
 * @returns 导入字段定义列表；拉取失败返回空数组，由调用方守卫
 */
export function loadBiddingUnitSubjectImportFields(): Promise<ImportFieldDef[]> {
  return fetchImportFields(
    { menu: 'system_config', subPage: 'sys_bidding_unit_subject', subModule: 'subject_basic' },
    BIDDING_UNIT_SUBJECT_IMPORT_OVERRIDES
  )
}

/**
 * 行富化：启用状态为枚举列，校验阶段已按选项转成 1/0（落在 statusText 上），
 * 这里改写回 status 并补缺省（未填为启用）。不能再按中文「停用」判断——拿到的已是数值
 */
export function enrichBiddingUnitSubjectRow(
  payload: Record<string, unknown>,
  _raw: ParsedRow
): string[] {
  payload.status = payload.statusText === 0 ? 0 : 1
  delete payload.statusText
  return []
}

/** 提交单条投标单位主体 */
export function submitBiddingUnitSubjectRow(payload: Record<string, unknown>): Promise<unknown> {
  return addBiddingUnitSubject(payload as Partial<BiddingUnitSubject>)
}
