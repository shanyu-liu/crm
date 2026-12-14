/**
 * 合同主体批量导入配置：配置驱动字段（跟随「合同主体信息」编排）+ 提交
 * 字段结构/顺序/必填由 subject_basic 编排派生（编排增删字段 → 导入模板同步变化）；
 * 启用状态为枚举，选项由 SUBJECT_IMPORT_OVERRIDES 注入（配置无法表达的定制逃生舱）。
 */
import { addContractSubject, type ContractSubject } from '@/api/contractSubject'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import { fetchImportFields, type ImportOverrideMap } from '@/components/DynamicForm/importFields'

// 启用状态枚举（导入按中文文案填写，enrich 反查回数值）
const STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 }
]

/**
 * 合同主体导入字段覆盖表（key=编排 dictCode）：注入编排无法表达的元数据
 * - subjectName：主体名称行间查重
 * - status：枚举选项 + 名称列改写（导入填中文，enrich 反查回数值）
 */
const SUBJECT_IMPORT_OVERRIDES: ImportOverrideMap = {
  subjectName: { unique: true, width: 24 },
  registerPlace: { width: 24 },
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
  extAttr: { width: 12 }
}

/**
 * 拉取合同主体导入字段（配置驱动）：从「合同主体信息」编排派生，叠加覆盖表
 * @returns 导入字段定义列表；拉取失败返回空数组，由调用方守卫
 */
export function loadSubjectImportFields(): Promise<ImportFieldDef[]> {
  return fetchImportFields(
    { menu: 'system_config', subPage: 'sys_contract_subject', subModule: 'subject_basic' },
    SUBJECT_IMPORT_OVERRIDES
  )
}

/**
 * 行富化：启用状态为枚举列，校验阶段已按选项把中文转成 1/0（落在 statusText 上），
 * 这里改写回 status 并补缺省（未填为启用）。不能再按中文「停用」判断——拿到的已是数值
 */
export function enrichSubjectRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  payload.status = payload.statusText === 0 ? 0 : 1
  delete payload.statusText
  return []
}

/** 提交单条合同主体 */
export function submitSubjectRow(payload: Record<string, unknown>): Promise<unknown> {
  return addContractSubject(payload as Partial<ContractSubject>)
}
