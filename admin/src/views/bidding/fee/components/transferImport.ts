// 通用结算支出「结算明细导入」：模板下载 + Excel 解析为结算明细行
// 模板表头按业务给定的导入模板：项目名称 / 结算内容 / 结算金额（含税）/ 增值税税额 / 增值税是否抵扣项目成本
import type { TransferProjectOption, TransferSettleItem } from '@/api/biddingFee'
import { generateImportTemplate, parseImportFile, type ImportFieldDef } from '@/utils/importExcel'

const YES_NO = [
  { label: '是', value: '是' },
  { label: '否', value: '否' }
]

const IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'projectName',
    label: '项目名称',
    required: true,
    type: 'text',
    width: 40,
    hint: '须与系统中可选交付项目名称完全一致'
  },
  {
    prop: 'content',
    label: '结算内容',
    required: true,
    type: 'text',
    width: 30,
    rules: { maxLength: 200 }
  },
  { prop: 'amount', label: '结算金额（含税）', required: true, type: 'number', rules: { min: 0 } },
  {
    prop: 'tax',
    label: '增值税税额',
    required: false,
    type: 'number',
    hint: '不填按 0；不得超过结算金额（含税）',
    rules: { min: 0 }
  },
  {
    prop: 'deductCost',
    label: '增值税是否抵扣项目成本',
    required: false,
    type: 'enum',
    width: 26,
    options: YES_NO,
    hint: '不填按「否」'
  }
]

export function downloadSettleTemplate() {
  return generateImportTemplate({ objectName: '结算明细', fields: IMPORT_FIELDS })
}

/** 数字单元格解析：空串返回 null（Number('') 为 0 会混过校验） */
function toNum(v: unknown): number | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

/** 单行转换与校验：返回 [明细, 错误]，错误为空串表示通过 */
function toItem(
  raw: Record<string, string>,
  projects: TransferProjectOption[]
): [TransferSettleItem | null, string] {
  const name = String(raw['项目名称'] ?? '').trim()
  const content = String(raw['结算内容'] ?? '').trim()
  const amount = toNum(raw['结算金额（含税）'])
  const tax = toNum(raw['增值税税额'])
  const deduct = String(raw['增值税是否抵扣项目成本'] ?? '').trim()

  if (!name) return [null, '项目名称不能为空']
  const project = projects.find((p) => p.name === name)
  if (!project) return [null, `项目「${name}」不存在或不属于当前项目类型`]
  if (!content) return [null, '结算内容不能为空']
  if (content.length > 200) return [null, '结算内容不能超过 200 字']
  if (amount === null) return [null, '结算金额（含税）不能为空']
  if (Number.isNaN(amount) || amount <= 0) return [null, '结算金额（含税）须为大于 0 的数字']
  if (Number.isNaN(tax) || (tax !== null && tax < 0)) return [null, '增值税税额格式不正确']
  if (tax !== null && tax > amount) return [null, '增值税税额不能超过结算金额（含税）']
  if (deduct && deduct !== '是' && deduct !== '否')
    return [null, '增值税是否抵扣项目成本只能填「是」或「否」']

  return [
    {
      projectId: project.id,
      content,
      // 模板无专票列：填了增值税税额视为专票，税率留空待用户在表单补选
      isVatSpecial: (tax ?? 0) > 0,
      deductCost: deduct === '是',
      amount,
      taxRate: '',
      tax: tax ?? 0
    },
    ''
  ]
}

/** 解析导入文件：合法行转结算明细，非法行带 Excel 行号返回 */
export async function parseSettleFile(file: File, projects: TransferProjectOption[]) {
  const rows = await parseImportFile(
    file,
    IMPORT_FIELDS.map((field) => field.label)
  )
  const items: TransferSettleItem[] = []
  const errors: string[] = []
  rows.forEach((raw, i) => {
    const [item, err] = toItem(raw, projects)
    // 解析结果已去表头，Excel 行号 = 下标 + 2
    if (err) errors.push(`第 ${i + 2} 行：${err}`)
    else if (item) items.push(item)
  })
  return { items, errors }
}
