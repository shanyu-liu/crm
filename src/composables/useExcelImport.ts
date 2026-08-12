import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  generateImportTemplate,
  parseImportFile,
  type ImportFieldDef,
  type ParsedRow
} from '@/utils/importExcel'
import { exportRowsToExcel } from '@/utils/exportExcel'
import { mapWithConcurrency } from '@/composables/useExcelExport'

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
}

/** 提交后单行结果 */
export interface SubmitResultRow {
  index: number
  raw: ParsedRow
  success: boolean
  message: string
}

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
  /** 提交并发批大小，缺省 5 */
  batchSize?: number
  /** 预加载关联数据（如客户/部门/用户列表），在校验开始前调用一次 */
  preload?: () => Promise<void>
}

/** 归一化枚举输入：兼容用户填写的空白差异 */
function normalize(text: string): string {
  return text.replace(/\s+/g, '').trim()
}

/**
 * 校验并转换单个字段值
 * @returns { value: 转换后入库值; error: 错误文案（空表示通过） }
 */
function validateField(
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
      return { value: num, error: '' }
    }
    case 'date': {
      // 仅接受 YYYY-MM-DD
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val))
        return { value: undefined, error: `「${field.label}」日期格式应为 YYYY-MM-DD` }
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
      const parts = val.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)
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
      const seg = val.split(/[/／]/).map((s) => s.trim()).filter(Boolean)
      return { value: seg, error: '' }
    }
    default:
      return { value: val, error: '' }
  }
}

export function useExcelImport(options: UseExcelImportOptions) {
  const { objectName, fields, notice, enrich, submitRow, batchSize = 5, preload } = options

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
    parsing.value = true
    validatedRows.value = []
    submitResults.value = []
    try {
      if (preload) await preload()
      const rows = await parseImportFile(file)
      if (rows.length === 0) {
        ElMessage.warning('未解析到有效数据行，请检查是否按模板填写')
        return false
      }
      // 唯一字段行间查重：记录已出现的值
      const uniqueSeen: Record<string, Set<string>> = {}
      fields.filter((f) => f.unique).forEach((f) => (uniqueSeen[f.prop] = new Set()))

      const result: ValidatedRow[] = []
      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i]
        const payload: Record<string, unknown> = {}
        const errors: string[] = []
        // 逐字段校验转换
        for (const f of fields) {
          const { value, error } = validateField(f, raw[f.label] ?? '')
          if (error) errors.push(error)
          else if (value !== undefined) payload[f.prop] = value
          // 唯一字段查重
          if (f.unique && !error && value !== undefined) {
            const key = String(value)
            if (uniqueSeen[f.prop].has(key)) errors.push(`「${f.label}」值「${key}」在文件内重复`)
            else uniqueSeen[f.prop].add(key)
          }
        }
        // 额外富化/关联反查（仅在基础校验通过时执行，避免脏数据反查）
        if (errors.length === 0 && enrich) {
          const extra = await enrich(payload, raw)
          if (extra.length) errors.push(...extra)
        }
        result.push({ index: i + 1, raw, payload, errors })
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
    try {
      await mapWithConcurrency(
        rows,
        batchSize,
        async (row) => {
          try {
            await submitRow(row.payload)
            results.push({ index: row.index, raw: row.raw, success: true, message: '导入成功' })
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
      const okCount = results.filter((r) => r.success).length
      const failCount = results.length - okCount
      if (failCount === 0) ElMessage.success(`成功导入 ${okCount} 条`)
      else ElMessage.warning(`导入完成：成功 ${okCount} 条，失败 ${failCount} 条`)
      return okCount
    } finally {
      submitting.value = false
      submitProgress.value = ''
    }
  }

  /** 导出校验失败明细（原始填写内容 + 失败原因），便于用户修正后重传 */
  function exportInvalid(): void {
    const rows = invalidRows.value
    if (rows.length === 0) {
      ElMessage.warning('没有失败数据可导出')
      return
    }
    // 列 = 全部字段中文表头 + 失败原因
    const columns = [
      ...fields.map((f) => ({ prop: f.label, label: f.label })),
      { prop: '__error', label: '失败原因' }
    ]
    const data = rows.map((r) => ({ ...r.raw, __error: r.errors.join('；') }))
    exportRowsToExcel(`${objectName}导入失败明细`, columns, data)
  }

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
    reset
  }
}

