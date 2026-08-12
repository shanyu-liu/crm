/**
 * 批量导入通用工具层
 * 职责：
 * 1. 用 exceljs 生成「与页面字段对齐」的导入模板（必填标记 + 枚举列原生下拉 + 填写说明 Sheet）
 * 2. 用 xlsx 解析用户上传的 Excel 为原始行数据（表头中文 label → 值）
 * 说明：exceljs 负责写（社区版 xlsx 不支持写数据校验/下拉），xlsx 负责读，两库各司其职
 */
import ExcelJS from 'exceljs'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

/** 枚举选项：中文 label 用于模板下拉与展示，value 为入库实际值 */
export interface ImportEnumOption {
  label: string
  value: string | number
}

/** 字段类型：决定校验方式与模板提示文案 */
export type ImportFieldType =
  | 'text' // 文本
  | 'number' // 数字
  | 'date' // 日期（YYYY-MM-DD）
  | 'enum' // 单选枚举（下拉）
  | 'multiEnum' // 多选枚举（逗号分隔多个中文 label）
  | 'region' // 省/市（「省/市」或「省」格式）

/**
 * 单个导入字段定义：描述该字段在模板与校验中的全部规则
 * 与页面新增表单字段一一对齐，是「模板与页面一致」的唯一事实来源
 */
export interface ImportFieldDef {
  /** 入库字段名（提交 payload 的 key） */
  prop: string
  /** 中文表头（与页面表单 label 一致），作为模板列头与解析匹配依据 */
  label: string
  /** 是否必填（与页面表单 rules 一致），模板表头会加 * 前缀 */
  required: boolean
  /** 字段类型 */
  type: ImportFieldType
  /** enum/multiEnum 类型的可选项 */
  options?: ImportEnumOption[]
  /** 填写说明（模板说明 Sheet 展示，如格式要求、示例） */
  hint?: string
  /** 是否唯一字段（导入时行间查重，如客户税号） */
  unique?: boolean
  /** 列宽（模板列宽，字符数），缺省 20 */
  width?: number
}

/** 模板生成配置 */
export interface ImportTemplateOptions {
  /** 对象名（用于文件名与说明标题，如「客户档案」） */
  objectName: string
  /** 字段定义列表 */
  fields: ImportFieldDef[]
  /** 顶部导入须知（说明 Sheet 展示的整体提示，可多行） */
  notice?: string[]
}

/** 数据行 Sheet 名（解析时定位数据页） */
const DATA_SHEET_NAME = '数据填写'
/** 说明 Sheet 名 */
const GUIDE_SHEET_NAME = '填写说明'
/** 模板数据行预留的空白行数（供用户填写，并挂载下拉校验） */
const TEMPLATE_BLANK_ROWS = 200

/** 表头单元格填充色（浅蓝，突出表头） */
const HEADER_FILL = 'FFE8F0FE'
/** 必填表头字体色（红，提示必填） */
const REQUIRED_COLOR = 'FFC0392B'

/** 生成表头文案：必填字段加 * 前缀 */
function headerText(field: ImportFieldDef): string {
  return field.required ? `*${field.label}` : field.label
}

/** 构建列的类型/枚举提示文案（用于说明 Sheet） */
function typeHint(field: ImportFieldDef): string {
  switch (field.type) {
    case 'number':
      return '数字'
    case 'date':
      return '日期，格式 YYYY-MM-DD（如 2026-08-06）'
    case 'enum':
      return `单选，仅可填：${(field.options || []).map((o) => o.label).join(' / ')}`
    case 'multiEnum':
      return `多选，多个用逗号分隔，仅可填：${(field.options || []).map((o) => o.label).join(' / ')}`
    case 'region':
      return '地区，格式「省/市」或「省」（如 江苏省/南京市）'
    default:
      return '文本'
  }
}

/** 列号转 Excel 列字母（1 → A，27 → AA），用于数据校验区间引用 */
function colLetter(index: number): string {
  let n = index
  let letter = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    letter = String.fromCharCode(65 + rem) + letter
    n = Math.floor((n - 1) / 26)
  }
  return letter
}

/**
 * 构建下拉 list 校验的内联公式
 * exceljs 内联 list 用 "a,b,c" 形式：label 含逗号会破坏分隔、含双引号会破坏字符串、
 * 整体超 Excel 255 字符上限会静默失效——任一情况返回 null，调用方跳过下拉改由校验兜底
 * @returns 合法公式字符串；无法安全内联时返回 null
 */
function buildListFormula(labels: string[]): string | null {
  if (labels.some((l) => l.includes(',') || l.includes('，') || l.includes('"'))) return null
  const joined = labels.join(',')
  // 预留首尾引号 2 字符，公式整体（含引号）不得超过 255
  if (joined.length + 2 > 255) return null
  return `"${joined}"`
}

/**
 * 生成并下载导入模板（.xlsx）
 * 数据页：首行为表头（必填加 *），枚举列挂原生下拉校验；说明页：逐字段列出必填性/类型/取值
 */
export async function generateImportTemplate(options: ImportTemplateOptions): Promise<void> {
  const { objectName, fields, notice = [] } = options
  const workbook = new ExcelJS.Workbook()

  // ===== 数据填写 Sheet =====
  const dataSheet = workbook.addWorksheet(DATA_SHEET_NAME)
  dataSheet.columns = fields.map((f) => ({
    header: headerText(f),
    key: f.prop,
    width: f.width ?? 20
  }))
  // 表头样式：加粗、浅蓝底、必填红字、居中
  const headerRow = dataSheet.getRow(1)
  headerRow.height = 22
  fields.forEach((f, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.font = { bold: true, color: { argb: f.required ? REQUIRED_COLOR : 'FF303133' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' }
    }
  })
  headerRow.commit()

  fields.forEach((f, i) => {
    const letter = colLetter(i + 1)
    // 日期列强制文本格式，阻止 Excel 把用户输入的 2026-08-06 自动转成日期序列号，保证解析拿到原始字符串
    if (f.type === 'date') {
      for (let r = 2; r <= TEMPLATE_BLANK_ROWS + 1; r++) {
        dataSheet.getCell(`${letter}${r}`).numFmt = '@'
      }
      return
    }
    // 枚举列挂原生下拉：对单选枚举列的空白数据区设置 list 数据校验
    if (f.type !== 'enum' || !f.options?.length) return
    const listFormula = buildListFormula(f.options.map((o) => o.label))
    // label 含逗号/引号或整体超 Excel 255 字符上限时无法安全内联，跳过下拉（改由说明页 + 导入校验兜底），避免生成损坏的校验规则
    if (!listFormula) return
    for (let r = 2; r <= TEMPLATE_BLANK_ROWS + 1; r++) {
      dataSheet.getCell(`${letter}${r}`).dataValidation = {
        type: 'list',
        allowBlank: !f.required,
        formulae: [listFormula],
        showErrorMessage: true,
        errorStyle: 'error',
        errorTitle: '取值不合法',
        error: `请从下拉列表中选择：${f.options.map((o) => o.label).join(' / ')}`
      }
    }
  })
  dataSheet.views = [{ state: 'frozen', ySplit: 1 }]

  // ===== 填写说明 Sheet =====
  buildGuideSheet(workbook, objectName, fields, notice)

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const safeName = `${objectName}导入模板`.replace(/[/\\:*?"<>|]/g, '_')
  saveAs(blob, `${safeName}.xlsx`)
}

/** 构建「填写说明」Sheet：导入须知 + 逐字段规则表 */
function buildGuideSheet(
  workbook: ExcelJS.Workbook,
  objectName: string,
  fields: ImportFieldDef[],
  notice: string[]
): void {
  const guide = workbook.addWorksheet(GUIDE_SHEET_NAME)
  guide.columns = [
    { width: 24 },
    { width: 10 },
    { width: 60 }
  ]
  // 标题
  const titleRow = guide.addRow([`${objectName} 批量导入填写说明`])
  titleRow.getCell(1).font = { bold: true, size: 14 }
  guide.mergeCells(titleRow.number, 1, titleRow.number, 3)
  guide.addRow([])

  // 导入须知
  const defaultNotice = [
    '1. 请在「数据填写」页从第 2 行开始逐行填写，表头行请勿修改或删除。',
    '2. 表头带 * 的为必填项，不填将导入失败。',
    '3. 下拉字段请从单元格右侧下拉箭头中选择，不要手动输入其他值。',
    '4. 多选字段（如项目类型）填多个值时用中文逗号「，」或英文逗号「,」分隔。',
    '5. 关联字段（如客户名称、部门、负责人）请填写系统中已存在的准确名称，系统按名称匹配。',
    '6. 导入后系统会逐行校验，成功与失败数据分开展示，确认无误后方可提交入库。'
  ]
  ;[...defaultNotice, ...notice].forEach((line) => {
    const row = guide.addRow([line])
    guide.mergeCells(row.number, 1, row.number, 3)
    row.getCell(1).alignment = { wrapText: true, vertical: 'middle' }
  })
  guide.addRow([])

  // 字段规则表头
  const th = guide.addRow(['字段名称', '是否必填', '填写规则 / 可选值'])
  th.eachCell((cell) => {
    cell.font = { bold: true }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } }
    cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' } }
  })
  // 逐字段
  fields.forEach((f) => {
    const row = guide.addRow([f.label, f.required ? '必填' : '选填', f.hint || typeHint(f)])
    row.getCell(2).alignment = { horizontal: 'center' }
    row.getCell(3).alignment = { wrapText: true }
    if (f.required) row.getCell(2).font = { color: { argb: REQUIRED_COLOR }, bold: true }
  })
}

/** 解析结果：每行是「表头中文 label → 单元格原始值」的映射 */
export type ParsedRow = Record<string, string>

/**
 * 将 Date 格式化为 YYYY-MM-DD（按本地时区取值）
 * 不用 toISOString，避免其按 UTC 输出时因时区偏移导致日期整体前移一天
 */
function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 解析上传的 Excel 文件为原始行数组
 * 定位「数据填写」Sheet（无则取第一个 Sheet），以首行为表头，去掉表头 * 前缀后作为 key
 * @param file 用户选择的文件对象
 * @returns 行数组（不含表头行与全空行）
 */
export async function parseImportFile(file: File): Promise<ParsedRow[]> {
  const buffer = await file.arrayBuffer()
  // cellDates 让日期单元格解析为 Date 对象（而非序列号），便于统一格式化为 YYYY-MM-DD
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  // 优先取数据页，兼容用户另存后 Sheet 名不变的情况；找不到用第一个
  const sheetName = workbook.SheetNames.includes(DATA_SHEET_NAME)
    ? DATA_SHEET_NAME
    : workbook.SheetNames[0]
  if (!sheetName) return []
  const sheet = workbook.Sheets[sheetName]
  // header:1 得到二维数组，便于自行处理表头（去 * 前缀）
  const aoa = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: ''
  })
  if (aoa.length < 2) return []
  // 首行表头：去掉必填 * 前缀与首尾空白
  const headers = (aoa[0] as unknown[]).map((h) => String(h ?? '').replace(/^\*/, '').trim())
  const rows: ParsedRow[] = []
  for (let i = 1; i < aoa.length; i++) {
    const raw = aoa[i] as unknown[]
    const row: ParsedRow = {}
    let hasValue = false
    headers.forEach((key, colIdx) => {
      if (!key) return
      const cell = raw[colIdx]
      // 日期单元格（cellDates 下为 Date）统一格式化为 YYYY-MM-DD，兼容用户自有文件里被 Excel 转成日期类型的场景
      const val = cell instanceof Date ? formatDate(cell) : String(cell ?? '').trim()
      row[key] = val
      if (val) hasValue = true
    })
    // 跳过全空行（用户模板残留的空白行）
    if (hasValue) rows.push(row)
  }
  return rows
}

