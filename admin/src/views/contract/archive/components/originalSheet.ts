/**
 * 原件批量归档表格：导入模板定义、表格行解析与提交明细组装（弹窗只负责读文件与展示结果）
 * 模板列：合同编号*、合同名称、归档编号、存放位置、原件数量、是否复印件、未复印原因、备注
 */
import * as XLSX from 'xlsx'
import { generateImportTemplate, type ImportFieldDef } from '@/utils/importExcel'
import type {
  ArchiveFormPayload,
  ArchiveType,
  BatchRecognizeResult,
  CopyFlag
} from '@/api/contractFlow'
import type { Contract } from '@/api/contract'

/** 匹配成功的明细：原件额外带原件登记字段 */
export type MatchedItem = BatchRecognizeResult['items'][number] & ArchiveFormPayload
/** 预览结果：与批量识别同结构，明细放宽为可带原件登记字段 */
export type PreviewResult = Omit<BatchRecognizeResult, 'items'> & { items: MatchedItem[] }

const ORIGINAL_IMPORT_FIELDS: ImportFieldDef[] = [
  { prop: 'contractCode', label: '合同编号', required: true, type: 'text', width: 24 },
  { prop: 'contractName', label: '合同名称', required: false, type: 'text', width: 32 },
  {
    prop: 'archiveNo',
    label: '归档编号',
    required: false,
    type: 'text',
    width: 20,
    hint: '选填，最长50字'
  },
  {
    prop: 'location',
    label: '存放位置',
    required: false,
    type: 'text',
    width: 24,
    // 仅供填写说明页展示长度上限，实际校验见 TEXT_LIMITS
    rules: { maxLength: 100 }
  },
  {
    prop: 'paperCount',
    label: '原件数量',
    required: false,
    type: 'number',
    width: 14,
    hint: '1-99 的整数，留空默认为1'
  },
  {
    prop: 'copyFlag',
    label: '是否复印件',
    required: false,
    type: 'text',
    width: 14,
    hint: '填写「是」或「否」'
  },
  {
    prop: 'copyReason',
    label: '未复印原因',
    required: false,
    type: 'text',
    width: 32,
    hint: '是否复印件为「否」时必填',
    // 仅供填写说明页展示长度上限，实际校验见 TEXT_LIMITS
    rules: { maxLength: 500 }
  },
  {
    prop: 'remark',
    label: '备注',
    required: false,
    type: 'text',
    width: 32,
    // 仅供填写说明页展示长度上限，实际校验见 TEXT_LIMITS
    rules: { maxLength: 500 }
  }
]

// 单次导入的数据行上限（不含表头与空行），避免超大表格一次性提交
const ORIGINAL_IMPORT_MAX_ROWS = 500

// 文本字段长度上限：与发起归档表单字段配置同口径
const TEXT_LIMITS: [keyof ArchiveFormPayload, string, number][] = [
  ['archiveNo', '归档编号', 50],
  ['location', '存放位置', 100],
  ['copyReason', '未复印原因', 500],
  ['remark', '备注', 500]
]

/** 下载原件归档导入模板 */
export function downloadOriginalTemplate() {
  generateImportTemplate({ objectName: '原件归档', fields: ORIGINAL_IMPORT_FIELDS })
}

/**
 * 读取原件归档表格首个工作表：返回表头行、数据行与首个数据行的 Excel 行号（1 起）
 * 下载的导入模板为双行表头（首行为横向合并的分组表头，第 2 行为字段表头），按 importExcel 同口径识别；
 * 自制表格首行即表头
 */
export async function readOriginalSheet(file: File) {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  if (!sheet) throw new Error('表格中没有可读取的工作表')
  // 已用区域起始行（0 起）：sheet_to_json 从这一行开始产出
  const startRow = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']).s.r : 0
  const grouped = (sheet['!merges'] || []).some((m) => m.s.r === startRow && m.e.r === startRow)
  const headerIndex = grouped ? 1 : 0
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    // 取单元格显示文本而非原始数值：纯数字合同编号（如 00123）按数值存储时不丢前导零
    raw: false,
    // 保留空行，保证数组下标与 Excel 行号一一对应（失败提示的行号依赖此口径，与 importExcel 一致）
    blankrows: true
  })
  const headers = aoa[headerIndex] || []
  const rows = aoa.slice(headerIndex + 1)
  const filled = rows.filter((r) => r.some((cell) => String(cell ?? '').trim())).length
  if (filled > ORIGINAL_IMPORT_MAX_ROWS) {
    throw new Error(`单次最多导入 ${ORIGINAL_IMPORT_MAX_ROWS} 行，请拆分后再导入`)
  }
  return { headers, rows, firstDataRow: startRow + headerIndex + 2 }
}

/** 单行原件登记字段：取值并校验，reason 为空串表示通过 */
function parseRowForm(get: (label: string) => string) {
  const countText = get('原件数量')
  // 只认纯数字文本（Number() 会把 0x10、1e3 也转成整数），上限与发起归档表单 max 99 同口径
  const paperCount = !countText ? 1 : /^\d+$/.test(countText) ? Number(countText) : NaN
  const copyFlag = get('是否复印件')
  const form: ArchiveFormPayload = {
    archiveNo: get('归档编号'),
    location: get('存放位置'),
    paperCount,
    copyFlag: copyFlag as CopyFlag | '',
    copyReason: copyFlag === '否' ? get('未复印原因') : '',
    remark: get('备注')
  }
  let reason = ''
  const countOk = Number.isInteger(paperCount) && paperCount >= 1 && paperCount <= 99
  if (!countOk) reason = '原件数量须为 1-99 的整数'
  else if (copyFlag && copyFlag !== '是' && copyFlag !== '否') reason = '是否复印件只能填写是或否'
  else if (copyFlag === '否' && !form.copyReason) reason = '是否复印件为「否」时请填写未复印原因'
  else {
    const over = TEXT_LIMITS.find(([key, , max]) => String(form[key] ?? '').length > max)
    if (over) reason = `${over[1]}不能超过 ${over[2]} 个字`
  }
  return { form, reason }
}

/**
 * 解析原件归档表格：按合同编号匹配可归档合同，并校验原件登记字段
 * @param headers 表头行（去掉必填星号后按列名匹配）
 * @param rows 数据行
 * @param contracts 可归档合同（已生效 / 已终止）
 * @param firstDataRow 首个数据行的 Excel 行号（1 起），失败提示「第N行」按此换算
 */
export function parseOriginalRows(
  headers: unknown[],
  rows: unknown[][],
  contracts: Contract[],
  firstDataRow = 2
): PreviewResult {
  const colOf = new Map(headers.map((h, i) => [String(h).trim().replace(/^\*/, ''), i]))
  if (!colOf.has('合同编号')) throw new Error('表格缺少必填列「合同编号」')
  const byCode = new Map(contracts.map((c) => [c.code.toUpperCase(), c]))
  const items: MatchedItem[] = []
  const failures: PreviewResult['failures'] = []
  const seenIds = new Set<number>()
  rows.forEach((row, index) => {
    const get = (label: string) => {
      const i = colOf.get(label)
      return i === undefined ? '' : String(row[i] ?? '').trim()
    }
    const code = get('合同编号').toUpperCase()
    if (!code) {
      // 整行全空才跳过；有内容却缺合同编号的行记为失败，避免静默丢弃
      if (row.some((cell) => String(cell ?? '').trim())) {
        failures.push({ fileName: `第${index + firstDataRow}行`, reason: '合同编号为空' })
      }
      return
    }
    const contract = byCode.get(code)
    const rowName = get('合同名称')
    const { form, reason: formReason } = parseRowForm(get)
    let reason = ''
    if (!contract) reason = `未找到有效合同 ${code}`
    else if (contract.archiveOriginal === '是') reason = '合同原件已归档'
    // 与单条发起归档的可选合同同口径：有在途审批的合同不可归档
    else if (contract.pendingAction) reason = '合同存在在途审批'
    else if (!contract.archivistId) reason = '合同未设置归档人'
    else if (rowName && rowName !== contract.name) reason = '合同名称与合同编号不匹配'
    else if (seenIds.has(contract.id)) reason = '表格中合同编号重复'
    // 归档编号允许重复，不做表内去重
    else reason = formReason
    const line = `第${index + firstDataRow}行`
    if (reason || !contract) {
      failures.push({ fileName: `${line} ${code}`, reason: reason || '合同不存在' })
      return
    }
    seenIds.add(contract.id)
    items.push({
      fileName: line,
      contractId: contract.id,
      contractCode: contract.code,
      contractName: contract.name,
      ...form
    })
  })
  if (!items.length && !failures.length) throw new Error('表格中没有可导入的数据行')
  return {
    recognized: items.length + failures.length,
    matched: items.length,
    failed: failures.map((f) => f.fileName),
    items,
    failures
  }
}

/** 组装单条批量归档明细：扫描件带文件名（即该合同的扫描件附件），原件带原件登记字段 */
export function toBatchEntry(type: ArchiveType, item: MatchedItem) {
  if (type === '扫描件') return { contractId: item.contractId, fileName: item.fileName }
  return {
    contractId: item.contractId,
    archiveNo: item.archiveNo,
    location: item.location,
    paperCount: item.paperCount,
    copyFlag: item.copyFlag,
    copyReason: item.copyReason,
    remark: item.remark
  }
}
