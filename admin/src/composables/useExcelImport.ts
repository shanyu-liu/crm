import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  generateImportTemplate,
  parseImportFile,
  excelRowOf,
  type ImportFieldDef,
  type ParsedRow
} from '@/utils/importExcel'
import { exportRowsToExcel } from '@/utils/exportExcel'
import { mapWithConcurrency } from '@/composables/useExcelExport'
import { reportExportAudit, reportImportAudit } from '@/utils/auditReport'
import { setMockRequestSource } from '@/utils/http/mockRegistry'
import { createImportIssue, type ImportIssue } from '@/utils/importIssue'
import { buildImportIssueExport } from '@/utils/importIssueExport'

/**
 * 批量导入组合式
 * 封装：下载模板 → 解析上传文件 → 逐行校验（必填/枚举/类型/唯一）→ 枚举中文转 value
 * → 成功/失败分离 → 二次确认后逐行提交 → 失败明细导出
 */

/** 单行校验后的结果 */
export interface ValidatedRow {
  /** 行号（对应 Excel 数据行，从 1 起，即模板第 2 行为第 1 条） */
  index: number
  /** 原始填写内容（表头中文 → 值），用于失败明细回显 */
  raw: ParsedRow
  /** 转换后的入库 payload（校验通过时有效） */
  payload: Record<string, unknown>
  /** 校验错误信息数组，空表示通过 */
  errors: string[]
  /** 每项错误对应的字段、原始单元格内容和原因 */
  issues: ImportIssue[]
}

/** 提交后单行结果 */
export interface SubmitResultRow {
  index: number
  raw: ParsedRow
  success: boolean
  message: string
  /** 该行未直接入库，而是转为提交审批（如命中重复商机），审批通过后才生效 */
  approval?: boolean
}

/** submitRow 返回此标记表示该行已转为提交审批，结果页单独计数 */
export const IMPORT_APPROVAL_SUBMITTED = Symbol('importApprovalSubmitted')

/** useExcelImport 配置 */
export interface UseExcelImportOptions {
  /** 对象名（模板文件名 / 提示文案，如「客户档案」） */
  objectName: string
  /** 字段定义（与页面表单对齐，模板与校验的唯一事实来源） */
  fields: ImportFieldDef[]
  /** 导入须知补充（追加到模板说明页） */
  notice?: string[]
  /**
   * 行级额外校验与富化：在通用校验通过后调用，可做关联名称反查 ID、跨字段校验等
   * 返回 error 字符串数组（空数组表示通过）；可直接修改 payload 注入反查得到的字段
   */
  enrich?: (payload: Record<string, unknown>, raw: ParsedRow) => string[] | Promise<string[]>
  /** 提交单条数据的函数（复用页面单条创建接口），抛错即视为该行失败 */
  submitRow: (payload: Record<string, unknown>) => Promise<unknown>
  /**
   * 提交前批量预检（可选）：在逐行提交前调用一次，可做批量确认并记下每行的处理方式
   * 抛错时提示并按原逻辑逐行提交
   */
  beforeSubmit?: (rows: ValidatedRow[]) => Promise<void>
  /** 提交并发批大小，缺省 5 */
  batchSize?: number
  /**
   * 预加载关联数据，在文件解析后、逐行校验前调用一次
   * 传入已解析的行与字段定义，便于只把文件里出现的名称交给后端批量反查；抛错即中止本次解析并提示
   */
  preload?: (rows: ParsedRow[], fields: ImportFieldDef[]) => Promise<void>
}

/** 归一化枚举输入：兼容用户填写的空白差异 */
function normalize(text: string): string {
  return text.replace(/\s+/g, '').trim()
}

/**
 * 文本类取值约束校验：字符数区间 + 正则
 * 文案与页面表单保持一致（至多N个字符/至少N个字符/格式不正确），便于用户对照修改
 * @returns 错误文案，空串表示通过
 */
function checkText(field: ImportFieldDef, val: string): string {
  const r = field.rules
  if (!r) return ''
  if (r.minLength != null && val.length < r.minLength)
    return `「${field.label}」至少${r.minLength}个字符`
  if (r.maxLength != null && val.length > r.maxLength)
    return `「${field.label}」至多${r.maxLength}个字符（当前${val.length}个）`
  // 正则源串来自字典配置，可能因手填 custom 而非法；构造失败按「不校验」放过，
  // 避免一条坏规则把整批导入全判失败（页面表单侧同理，坏正则不阻塞录入）
  if (r.pattern) {
    let re: RegExp | null = null
    try {
      re = new RegExp(r.pattern)
    } catch {
      re = null
    }
    if (re && !re.test(val))
      return r.patternLabel
        ? `「${field.label}」应为${r.patternLabel}格式`
        : `「${field.label}」格式不正确`
  }
  return ''
}

/**
 * 数字类取值区间校验
 * @returns 错误文案，空串表示通过
 */
function checkNumberRange(field: ImportFieldDef, num: number): string {
  const r = field.rules
  if (!r) return ''
  if (r.min != null && num < r.min) return `「${field.label}」不小于${r.min}`
  if (r.max != null && num > r.max) return `「${field.label}」不大于${r.max}`
  return ''
}

/**
 * 校验并转换单个字段值（纯函数，无副作用；导出供校验规则的单元验证复用）
 * @returns { value: 转换后入库值; error: 错误文案（空表示通过） }
 */
export function validateField(
  field: ImportFieldDef,
  rawValue: string
): { value: unknown; error: string } {
  const val = (rawValue ?? '').trim()
  // 必填校验
  if (!val) {
    if (field.required) return { value: undefined, error: `「${field.label}」为必填项` }
    return { value: undefined, error: '' }
  }
  switch (field.type) {
    case 'number': {
      const num = Number(val)
      if (Number.isNaN(num)) return { value: undefined, error: `「${field.label}」必须为数字` }
      const rangeError = checkNumberRange(field, num)
      if (rangeError) return { value: undefined, error: rangeError }
      return { value: num, error: '' }
    }
    case 'date': {
      // 仅接受 YYYY-MM-DD，且须是真实存在的日期（拦 2026-02-30、2026-13-01 这类）
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val))
        return { value: undefined, error: `「${field.label}」日期格式应为 YYYY-MM-DD` }
      const [y, m, d] = val.split('-').map(Number)
      const dt = new Date(y, m - 1, d)
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d)
        return { value: undefined, error: `「${field.label}」日期「${val}」不存在` }
      return { value: val, error: '' }
    }
    case 'enum': {
      const opt = (field.options || []).find((o) => normalize(o.label) === normalize(val))
      if (!opt)
        return {
          value: undefined,
          error: `「${field.label}」取值「${val}」不合法，应为：${(field.options || [])
            .map((o) => o.label)
            .join('/')}`
        }
      return { value: opt.value, error: '' }
    }
    case 'multiEnum': {
      // 兼容中英文逗号、顿号分隔
      const parts = val
        .split(/[,，、]/)
        .map((s) => s.trim())
        .filter(Boolean)
      // 仅填分隔符（如单个逗号）时原始值非空但拆分后为空，必填字段需拦截，避免空数组绕过必填入库
      if (parts.length === 0)
        return field.required
          ? { value: undefined, error: `「${field.label}」为必填项` }
          : { value: undefined, error: '' }
      const values: (string | number)[] = []
      for (const p of parts) {
        const opt = (field.options || []).find((o) => normalize(o.label) === normalize(p))
        if (!opt)
          return {
            value: undefined,
            error: `「${field.label}」取值「${p}」不合法，应为：${(field.options || [])
              .map((o) => o.label)
              .join('/')}`
          }
        values.push(opt.value)
      }
      return { value: values, error: '' }
    }
    case 'region': {
      // 「省/市」或「省」，拆为数组交由 enrich 或调用方处理
      const seg = val
        .split(/[/／]/)
        .map((s) => s.trim())
        .filter(Boolean)
      return { value: seg, error: '' }
    }
    default: {
      // text 类：长度与正则约束（与页面表单 rules 同源，见 DynamicFormRenderer.ruleFor）
      const textError = checkText(field, val)
      if (textError) return { value: undefined, error: textError }
      return { value: val, error: '' }
    }
  }
}

export function useExcelImport(options: UseExcelImportOptions) {
  const {
    objectName,
    fields,
    notice,
    enrich,
    submitRow,
    beforeSubmit,
    batchSize = 5,
    preload
  } = options

  // 已解析并校验的全部行
  const validatedRows = ref<ValidatedRow[]>([])
  // 校验/解析进行中
  const parsing = ref(false)
  // 提交进行中
  const submitting = ref(false)
  // 提交进度文案
  const submitProgress = ref('')
  // 提交后结果（成功/失败明细）
  const submitResults = ref<SubmitResultRow[]>([])

  // 校验通过的行
  const validRows = computed(() => validatedRows.value.filter((r) => r.errors.length === 0))
  // 校验失败的行
  const invalidRows = computed(() => validatedRows.value.filter((r) => r.errors.length > 0))

  /** 下载导入模板 */
  async function downloadTemplate(): Promise<void> {
    if (fields.length === 0) {
      ElMessage.error('导入字段尚未加载，无法生成模板，请刷新页面后重试')
      return
    }
    try {
      await generateImportTemplate({ objectName, fields, notice })
    } catch (error: unknown) {
      ElMessage.error(error instanceof Error ? error.message : '模板生成失败')
    }
  }

  /**
   * 解析并校验上传文件
   * @returns 是否解析到有效数据
   */
  async function parseAndValidate(file: File): Promise<boolean> {
    if (parsing.value) return false
    if (fields.length === 0) {
      ElMessage.error('导入字段尚未加载，请刷新页面后重试')
      return false
    }
    parsing.value = true
    validatedRows.value = []
    submitResults.value = []
    try {
      const rows = await parseImportFile(
        file,
        fields.map((field) => field.label),
        fields.filter((field) => field.allowMissingHeader).map((field) => field.label)
      )
      if (rows.length === 0) {
        ElMessage.warning('未解析到有效数据行，请检查是否按模板填写')
        return false
      }
      if (preload) await preload(rows, fields)
      // 唯一字段行间查重：记录已出现的值
      const uniqueSeen: Record<string, Set<string>> = {}
      fields.filter((f) => f.unique).forEach((f) => (uniqueSeen[f.prop] = new Set()))

      const result: ValidatedRow[] = []
      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i]
        const payload: Record<string, unknown> = {}
        const errors: string[] = []
        const issues: ImportIssue[] = []
        // 逐字段校验转换
        for (const f of fields) {
          const { value, error } = validateField(f, raw[f.label] ?? '')
          if (error) {
            errors.push(error)
            issues.push(createImportIssue(f.label, raw[f.label] ?? '', error))
          } else if (value !== undefined) payload[f.prop] = value
          // 唯一字段查重
          if (f.unique && !error && value !== undefined) {
            const key = String(value)
            if (uniqueSeen[f.prop].has(key)) {
              const message = `「${f.label}」值「${key}」在文件内重复`
              errors.push(message)
              issues.push(createImportIssue(f.label, raw[f.label] ?? '', message))
            } else uniqueSeen[f.prop].add(key)
          }
        }
        // 额外富化/关联反查（仅在基础校验通过时执行，避免脏数据反查）
        if (errors.length === 0 && enrich) {
          const extra = await enrich(payload, raw)
          for (const message of extra) {
            errors.push(message)
            // 文案里出现多个列名时取最长的：一个列名包含另一个（如「区域」与「区域负责人」）时不归错列；
            // 等长时 sort 稳定，仍取字段顺序靠前的，与原先取第一个命中的行为一致
            const matchedField = fields
              .filter((field) => message.includes(field.label))
              .sort((a, b) => b.label.length - a.label.length)[0]
            const fieldLabel = matchedField?.label || '业务关联'
            const value = matchedField ? (raw[matchedField.label] ?? '') : ''
            issues.push(createImportIssue(fieldLabel, value, message))
          }
        }
        // 行号按 Excel 实际行换算（表头占第 1 行，故数据行号 = Excel 行 - 1），中间有空行也不错位
        const excelRow = excelRowOf(raw)
        result.push({ index: excelRow ? excelRow - 1 : i + 1, raw, payload, errors, issues })
      }
      validatedRows.value = result
      return true
    } catch (error: unknown) {
      ElMessage.error(error instanceof Error ? error.message : '文件解析失败')
      return false
    } finally {
      parsing.value = false
    }
  }

  /**
   * 二次确认后提交：仅提交校验通过的行，逐行调 submitRow，分批并发
   * @returns 成功条数
   */
  async function submit(): Promise<number> {
    if (submitting.value) return 0
    const rows = validRows.value
    if (rows.length === 0) {
      ElMessage.warning('没有可提交的有效数据')
      return 0
    }
    submitting.value = true
    submitProgress.value = ''
    const results: SubmitResultRow[] = []
    // 批量预检（如重复商机统一确认）失败时不阻断导入，按原逻辑逐行提交
    if (beforeSubmit) {
      try {
        await beforeSubmit(rows)
      } catch (error: unknown) {
        ElMessage.warning(error instanceof Error ? error.message : '提交前预检失败')
      }
    }
    // 导入期间逐条新增的日志标注「批量导入」来源，与手工新增区分
    setMockRequestSource('批量导入')
    try {
      await mapWithConcurrency(
        rows,
        batchSize,
        async (row) => {
          try {
            const outcome = await submitRow(row.payload)
            const approval = outcome === IMPORT_APPROVAL_SUBMITTED
            results.push({
              index: row.index,
              raw: row.raw,
              success: true,
              approval,
              message: approval ? '已提交审批' : '导入成功'
            })
          } catch (error: unknown) {
            // 单行失败不阻断其余行
            const msg = error instanceof Error ? error.message : '提交失败'
            results.push({ index: row.index, raw: row.raw, success: false, message: msg })
          }
        },
        (done) => {
          submitProgress.value = `正在提交 ${done}/${rows.length}`
        }
      )
      submitResults.value = results.sort((a, b) => a.index - b.index)
      // 成功只计直接入库的行；转审批的行单独计数，不计入成功也不计入失败
      const okCount = results.filter((r) => r.success && !r.approval).length
      const approvalCount = results.filter((r) => r.approval).length
      const failCount = invalidRows.value.length + results.filter((r) => !r.success).length
      const approvalText = approvalCount ? `，已提交审批 ${approvalCount} 条` : ''
      if (failCount === 0) ElMessage.success(`成功导入 ${okCount} 条${approvalText}`)
      else ElMessage.warning(`导入完成：成功 ${okCount} 条${approvalText}，失败 ${failCount} 条`)
      // 汇总日志须在清除来源标记之后上报，否则摘要会被重复标注
      setMockRequestSource('')
      // 失败 = 校验未通过（未提交）+ 提交失败，与导入弹窗展示的口径一致
      reportImportAudit(objectName, okCount, [
        ...invalidRows.value.map((r) => ({
          index: r.index,
          message: `校验未通过：${r.errors.join('；')}`
        })),
        ...submitResults.value.filter((r) => !r.success)
      ])
      return okCount
    } finally {
      setMockRequestSource('')
      submitting.value = false
      submitProgress.value = ''
    }
  }

  /** 导出全部失败明细，每一项问题独立成行并保留原始行上下文 */
  function exportFailures(): void {
    const validationFailures = invalidRows.value
    const submitFailures = submitResults.value
      .filter((result) => !result.success)
      .map((result) => ({
        index: result.index,
        raw: result.raw,
        issues: [createImportIssue('提交结果', '', result.message)]
      }))
    const rows = [...validationFailures, ...submitFailures]
    if (!rows.length) {
      ElMessage.warning('没有失败数据可导出')
      return
    }
    const { columns, rows: data } = buildImportIssueExport(rows, fields)
    const name = `${objectName}导入失败明细`
    exportRowsToExcel(name, columns, data)
    reportExportAudit(name, [{ name: '失败明细', columns, rows: data }])
  }

  /** 保留原入口名，兼容已有调用方 */
  const exportInvalid = exportFailures

  /** 重置全部状态（关闭对话框 / 重新上传时调用） */
  function reset(): void {
    validatedRows.value = []
    submitResults.value = []
    submitProgress.value = ''
    parsing.value = false
    submitting.value = false
  }

  return {
    validatedRows,
    validRows,
    invalidRows,
    parsing,
    submitting,
    submitProgress,
    submitResults,
    downloadTemplate,
    parseAndValidate,
    submit,
    exportInvalid,
    exportFailures,
    reset
  }
}
