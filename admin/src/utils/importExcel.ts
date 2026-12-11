/**
 * 批量导入通用工具层
 * 职责：
 * 1. 用 exceljs 生成「与页面字段对齐」的导入模板（必填标记 + 枚举列原生下拉 + 填写说明 Sheet）
 * 2. 用 xlsx 解析用户上传的 Excel 为原始行数据（表头中文 label → 值）
 * 说明：exceljs 负责写（社区版 xlsx 不支持写数据校验/下拉），xlsx 负责读，两库各司其职
 */
import ExcelJS from 'exceljs'
import * as XLSX from 'xlsx'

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
 * 导入字段的取值约束：与页面表单校验同源（字典页「校验」Tab 配的规则）
 * 本层不感知字典模型，正则预设已由调用方解析成源串，故此处只留最终可执行的规则；
 * 各项为空即不校验。必填不在此处（required 是字段定义的独立属性）
 */
export interface ImportFieldRules {
  /** 最小字符数（文本类） */
  minLength?: number | null
  /** 最大字符数（文本类） */
  maxLength?: number | null
  /** 最小值（数字类） */
  min?: number | null
  /** 最大值（数字类） */
  max?: number | null
  /** 正则源串（预设编码已解析为源串，custom 用用户输入），文本类生效 */
  pattern?: string
  /** 正则不匹配时的提示用格式名（如「手机号」），缺省用通用文案 */
  patternLabel?: string
}

/**
 * 单个导入字段定义：描述该字段在模板与校验中的全部规则
 * 与页面新增表单字段一一对齐，是「模板与页面一致」的唯一事实来源
 */
export interface ImportFieldDef {
  /** 入库字段名（提交 payload 的 key） */
  prop: string
  /** 中文表头（与页面表单 label 一致），作为模板列头与解析匹配依据 */
  label: string
  /** 模板双行表头的一级分组；相邻同分组列会合并 */
  group?: string
  /** 是否必填（与页面表单 rules 一致），模板表头会加 * 前缀 */
  required: boolean
  /** 兼容不包含此列的旧模板 */
  allowMissingHeader?: boolean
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
  /** 取值约束（长度/数值区间/正则），与页面表单校验同源；缺省不校验 */
  rules?: ImportFieldRules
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

/**
 * 构建取值约束的说明文案（用于说明 Sheet）：让用户填表前就知道限制，
 * 而非提交后才被校验拦下。无约束返回空串
 */
function rulesHint(field: ImportFieldDef): string {
  const r = field.rules
  if (!r) return ''
  const parts: string[] = []
  if (r.minLength != null && r.maxLength != null) {
    // 定长字段（如 18 位统一社会信用代码）单独措辞，否则输出「18-18个字符」
    parts.push(
      r.minLength === r.maxLength
        ? `须为${r.minLength}个字符`
        : `${r.minLength}-${r.maxLength}个字符`
    )
  } else if (r.maxLength != null) parts.push(`至多${r.maxLength}个字符`)
  else if (r.minLength != null) parts.push(`至少${r.minLength}个字符`)
  if (r.min != null && r.max != null) parts.push(`取值 ${r.min}-${r.max}`)
  else if (r.min != null) parts.push(`不小于${r.min}`)
  else if (r.max != null) parts.push(`不大于${r.max}`)
  if (r.pattern) parts.push(r.patternLabel ? `${r.patternLabel}格式` : '需符合指定格式')
  // 措辞限定在「本文件内」：导入校验只在待导入行之间查重，不比对系统已有数据，
  // 写成「不可重复」会被理解为全表唯一，与实际拦截范围不符
  if (field.unique) parts.push('本文件内不可重复')
  return parts.join('，')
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
    key: f.prop,
    width: f.width ?? 20
  }))
  const groupRow = dataSheet.getRow(1)
  const headerRow = dataSheet.getRow(2)
  const groups = fields.map((field) => field.group || '字段信息')
  let groupStart = 1
  while (groupStart <= groups.length) {
    const groupName = groups[groupStart - 1]
    let groupEnd = groupStart
    while (groupEnd < groups.length && groups[groupEnd] === groupName) groupEnd++
    groupRow.getCell(groupStart).value = groupName
    if (groupEnd > groupStart) dataSheet.mergeCells(1, groupStart, 1, groupEnd)
    groupStart = groupEnd + 1
  }
  groupRow.height = 24
  headerRow.height = 60
  fields.forEach((f, i) => {
    const groupCell = groupRow.getCell(i + 1)
    groupCell.font = { bold: true, color: { argb: 'FF303133' } }
    groupCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE8F8' } }
    groupCell.alignment = { horizontal: 'center', vertical: 'middle' }
    groupCell.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' }
    }

    const cell = headerRow.getCell(i + 1)
    cell.value = headerText(f)
    cell.font = { bold: true, color: { argb: f.required ? REQUIRED_COLOR : 'FF303133' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } }
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    cell.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' }
    }
  })
  groupRow.commit()
  headerRow.commit()

  fields.forEach((f, i) => {
    const letter = colLetter(i + 1)
    // 日期列强制文本格式，阻止 Excel 把用户输入的 2026-08-06 自动转成日期序列号，保证解析拿到原始字符串
    if (f.type === 'date') {
      for (let r = 3; r <= TEMPLATE_BLANK_ROWS + 2; r++) {
        dataSheet.getCell(`${letter}${r}`).numFmt = '@'
      }
      return
    }
    // 枚举列挂原生下拉：对单选枚举列的空白数据区设置 list 数据校验
    if (f.type !== 'enum' || !f.options?.length) return
    const listFormula = buildListFormula(f.options.map((o) => o.label))
    // label 含逗号/引号或整体超 Excel 255 字符上限时无法安全内联，跳过下拉（改由说明页 + 导入校验兜底），避免生成损坏的校验规则
    if (!listFormula) return
    for (let r = 3; r <= TEMPLATE_BLANK_ROWS + 2; r++) {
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
  dataSheet.views = [{ state: 'frozen', ySplit: 2 }]

  // ===== 填写说明 Sheet =====
  buildGuideSheet(workbook, objectName, fields, notice)

  const buffer = await workbook.xlsx.writeBuffer()
  const { saveAs } = await import('file-saver')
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
  guide.columns = [{ width: 24 }, { width: 10 }, { width: 60 }]
  // 标题
  const titleRow = guide.addRow([`${objectName} 批量导入填写说明`])
  titleRow.getCell(1).font = { bold: true, size: 14 }
  guide.mergeCells(titleRow.number, 1, titleRow.number, 3)
  guide.addRow([])

  // 导入须知
  const defaultNotice = [
    '1. 请在「数据填写」页从第 3 行开始逐行填写，前两行是分组表头和字段表头，请勿修改或删除。',
    '2. 表头带 * 的为必填项，不填将导入失败。',
    '3. 下拉字段请从单元格右侧下拉箭头中选择，不要手动输入其他值。',
    '4. 多选字段填写多个选项时用中文逗号「，」或英文逗号「,」分隔。',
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
    // 约束与业务说明并存：hint 讲「填什么」，rulesHint 讲「限多长/什么格式」，缺一不可
    const desc = [f.hint || typeHint(f), rulesHint(f)].filter(Boolean).join('；')
    const row = guide.addRow([f.label, f.required ? '必填' : '选填', desc])
    row.getCell(2).alignment = { horizontal: 'center' }
    row.getCell(3).alignment = { wrapText: true }
    if (f.required) row.getCell(2).font = { color: { argb: REQUIRED_COLOR }, bold: true }
  })
}

/** 解析结果：每行是「表头中文 label → 单元格原始值」的映射 */
export type ParsedRow = Record<string, string>

// 行对象 → Excel 实际行号：不往 ParsedRow 里塞键（会混进 raw 回显与失败明细导出）
const excelRowMap = new WeakMap<ParsedRow, number>()

/**
 * 取某一导入列在全部行中出现过的值（去首尾空白、去空、去重），供预加载批量反查
 * 与逐字段校验同口径：文本列只 trim 不做其他转换
 * @param rows parseImportFile 返回的行
 * @param fields 字段定义（按 prop 找列标题，兼容配置驱动改写过的列名）
 * @param prop 字段 prop
 */
export function columnValuesOf(
  rows: ParsedRow[],
  fields: ImportFieldDef[],
  prop: string
): string[] {
  const label = fields.find((f) => f.prop === prop)?.label
  if (!label) return []
  return Array.from(new Set(rows.map((r) => String(r[label] ?? '').trim()).filter(Boolean)))
}

/**
 * 取解析行在 Excel 里的实际行号（1 起，含表头行）
 * @param row parseImportFile 返回的行
 * @returns 行号；非 parseImportFile 产出的行返回 undefined
 */
export function excelRowOf(row: ParsedRow): number | undefined {
  return excelRowMap.get(row)
}

/**
 * 把工作表里的日期单元格就地改写为 YYYY-MM-DD 文本
 *
 * 不用 XLSX 的 cellDates：xlsx 0.18.5 转 Date 时按历史 LMT 偏移换算，Asia/Shanghai 下
 * 序列号 46240（2026-08-06）会得到 8/5 23:59:17，日期整体前移一天。改为按单元格数字格式
 * 判断是否日期，再用 SSF.parse_date_code 直接从序列号取年月日，全程不经过 Date 与时区
 * @param sheet 由 cellNF:true 读入的工作表（单元格带 z 数字格式）
 */
function normalizeDateCells(sheet: XLSX.WorkSheet): void {
  const pad = (n: number) => String(n).padStart(2, '0')
  Object.keys(sheet).forEach((addr) => {
    if (addr.startsWith('!')) return
    const cell = sheet[addr] as XLSX.CellObject
    if (cell.t !== 'n' || typeof cell.v !== 'number' || !cell.z) return
    if (!XLSX.SSF.is_date(cell.z)) return
    const p = XLSX.SSF.parse_date_code(cell.v)
    if (!p) return
    cell.t = 's'
    cell.v = `${p.y}-${pad(p.m)}-${pad(p.d)}`
  })
}

/**
 * 解析上传的 Excel 文件为原始行数组
 * 定位「数据填写」Sheet（无则取第一个 Sheet），以首行为表头，去掉表头 * 前缀后作为 key
 * @param file 用户选择的文件对象
 * @param expectedHeaders 当前模板的列名
 * @param optionalHeaders 旧模板中允许缺少的列名
 * @returns 行数组（不含表头行与全空行）
 */
export async function parseImportFile(
  file: File,
  expectedHeaders?: string[],
  optionalHeaders: string[] = []
): Promise<ParsedRow[]> {
  const buffer = await file.arrayBuffer()
  // cellNF 保留单元格数字格式，供 normalizeDateCells 识别日期列（不用 cellDates，原因见该函数）
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true })
  // 优先取数据页，兼容用户另存后 Sheet 名不变的情况；找不到用第一个
  const sheetName = workbook.SheetNames.includes(DATA_SHEET_NAME)
    ? DATA_SHEET_NAME
    : workbook.SheetNames[0]
  if (!sheetName) return []
  const sheet = workbook.Sheets[sheetName]
  // 日期单元格统一转为 YYYY-MM-DD 文本，兼容用户自有文件里被 Excel 转成日期类型的场景
  normalizeDateCells(sheet)
  // header:1 得到二维数组，便于自行处理表头（去 * 前缀）
  // blankrows:true 保留中间空行占位，使数组下标与 Excel 行号一一对应（空行在下方循环里跳过），
  // 否则中间有空行时失败明细里的行号会和 Excel 实际行错开
  const aoa = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    blankrows: true,
    defval: ''
  })
  if (aoa.length < 2) return []
  // 工作表已用区域的起始行（1 起）：sheet_to_json 从这一行开始产出 aoa[0]
  const sheetStartRow = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']).s.r + 1 : 1
  // 兼容双行分组表头：检测首行横向合并单元格，字段名取第二行。
  // 普通单行模板仍从首行读取，保持其他导入业务兼容。
  const firstUsedRow = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']).s.r : 0
  const hasGroupedHeader = (sheet['!merges'] || []).some(
    (range) => range.s.r === firstUsedRow && range.e.r === firstUsedRow
  )
  const headerIndex = hasGroupedHeader ? 1 : 0
  const headers = ((aoa[headerIndex] as unknown[]) || []).map((h) =>
    String(h ?? '')
      .replace(/^\*/, '')
      .trim()
  )
  if (expectedHeaders) {
    const duplicateHeaders = headers.filter(
      (header, index) => header && headers.indexOf(header) !== index
    )
    if (duplicateHeaders.length) {
      throw new Error(`模板列重复：${Array.from(new Set(duplicateHeaders)).join('、')}`)
    }
    const expected = new Set(expectedHeaders)
    const actual = new Set(headers.filter(Boolean))
    const missing = expectedHeaders.filter(
      (header) => !actual.has(header) && !optionalHeaders.includes(header)
    )
    const unexpected = headers.filter((header) => header && !expected.has(header))
    if (missing.length || unexpected.length) {
      const parts = [
        missing.length ? `缺少：${missing.join('、')}` : '',
        unexpected.length ? `多余：${Array.from(new Set(unexpected)).join('、')}` : ''
      ].filter(Boolean)
      throw new Error(`模板列不匹配，${parts.join('；')}。请使用当前版本的导入模板。`)
    }
  }
  const rows: ParsedRow[] = []
  for (let i = headerIndex + 1; i < aoa.length; i++) {
    const raw = aoa[i] as unknown[]
    const row: ParsedRow = {}
    let hasValue = false
    headers.forEach((key, colIdx) => {
      if (!key) return
      const cell = raw[colIdx]
      const val = String(cell ?? '').trim()
      row[key] = val
      if (val) hasValue = true
    })
    // 跳过全空行（用户模板残留的空白行）
    if (!hasValue) continue
    // i 是相对工作表 used range 的行偏移，适用于单行和双行表头
    excelRowMap.set(row, sheetStartRow + i)
    rows.push(row)
  }
  return rows
}
