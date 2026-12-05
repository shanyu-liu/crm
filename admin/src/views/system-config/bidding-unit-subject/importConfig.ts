/** 投标单位主体批量导入配置。投标主体名称由用户直接填写，编号由系统生成。 */
import { addBiddingUnitSubject, type BiddingUnitSubject } from '@/api/biddingUnitSubject'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'

const STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 }
]

export const BIDDING_UNIT_SUBJECT_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'subjectName',
    label: '投标主体名称',
    required: true,
    type: 'text',
    unique: true,
    width: 24,
    rules: { minLength: 2, maxLength: 100 },
    hint: '手工填写投标主体名称'
  },
  { prop: 'dataCode', label: '数据项代码', required: false, type: 'text', width: 24 },
  {
    prop: 'status',
    label: '启用状态',
    required: false,
    type: 'enum',
    options: STATUS_OPTIONS,
    width: 12
  },
  { prop: 'financeCode', label: '财务编码', required: false, type: 'text', width: 16 },
  { prop: 'remark', label: '备注', required: false, type: 'text', width: 30 },
  { prop: 'extAttr', label: '扩展属性', required: false, type: 'text', width: 16 }
]

export function loadBiddingUnitSubjectImportFields(): Promise<ImportFieldDef[]> {
  return Promise.resolve(BIDDING_UNIT_SUBJECT_IMPORT_FIELDS)
}

export function enrichBiddingUnitSubjectRow(
  payload: Record<string, unknown>,
  _raw: ParsedRow
): string[] {
  const statusText = String(payload.status ?? '').trim()
  payload.status = statusText === '停用' ? 0 : 1
  return []
}

export function submitBiddingUnitSubjectRow(payload: Record<string, unknown>): Promise<unknown> {
  return addBiddingUnitSubject(payload as Partial<BiddingUnitSubject>)
}
