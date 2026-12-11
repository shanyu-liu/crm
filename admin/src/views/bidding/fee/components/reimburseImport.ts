// 公摊报销「批量导入」：模板下载 + Excel 解析为报销明细
// 模板表头按业务给定：公摊部门 / 费用所属年份 / 发生日期 / 单据张数 / 含税总额 / 不含税总额 / 是否增值税专用发票
import type { ReimburseItem } from '@/api/biddingFee'
import { generateImportTemplate, parseImportFile, type ImportFieldDef } from '@/utils/importExcel'
import { emptyReimburseItem } from './reimburseForm'

const YES_NO = [
  { label: '是', value: '是' },
  { label: '否', value: '否' }
]

const IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'shareDept',
    label: '公摊部门',
    required: true,
    type: 'text',
    hint: '须与组织架构中的部门名称完全一致'
  },
  {
    prop: 'feeYear',
    label: '费用所属年份',
    required: true,
    type: 'text',
    hint: '四位年份，如 2019'
  },
  {
    prop: 'occurDate',
    label: '发生日期',
    required: true,
    type: 'text',
    width: 24,
    hint: '如 2016-01-21 10:00:00，按日期部分导入'
  },
  { prop: 'billCount', label: '单据张数', required: true, type: 'number', rules: { min: 1 } },
  { prop: 'amount', label: '含税总额', required: true, type: 'number', rules: { min: 0 } },
  {
    prop: 'netAmount',
    label: '不含税总额',
    required: false,
    type: 'number',
    hint: '不填按含税总额；不得超过含税总额',
    rules: { min: 0 }
  },
  {
    prop: 'isVatSpecial',
    label: '是否增值税专用发票',
    required: false,
    type: 'enum',
    width: 22,
    options: YES_NO,
    hint: '不填按「否」'
  }
]

export function downloadShareTemplate() {
  return generateImportTemplate({ objectName: '公摊报销明细', fields: IMPORT_FIELDS })
}

/** 数字单元格解析：空串返回 null（Number('') 为 0 会混过校验） */
function toNum(v: unknown): number | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

/** 部门名称 → ID（平铺部门树） */
function flattenDepts(tree: any[], out = new Map<string, number>()) {
  tree.forEach((d) => {
    if (d?.name && !out.has(d.name)) out.set(d.name, d.id)
    if (d?.children?.length) flattenDepts(d.children, out)
  })
  return out
}

/** 单行转换与校验：返回 [明细, 错误]，错误为空串表示通过 */
function toItem(
  raw: Record<string, string>,
  depts: Map<string, number>,
  biddingId: number | null
): [ReimburseItem | null, string] {
  const deptName = String(raw['公摊部门'] ?? '').trim()
  const year = String(raw['费用所属年份'] ?? '').trim()
  const date = String(raw['发生日期'] ?? '')
    .trim()
    .slice(0, 10)
  const count = toNum(raw['单据张数'])
  const amount = toNum(raw['含税总额'])
  const net = toNum(raw['不含税总额'])
  const vat = String(raw['是否增值税专用发票'] ?? '').trim()

  if (!deptName) return [null, '公摊部门不能为空']
  const deptId = depts.get(deptName)
  if (!deptId) return [null, `公摊部门「${deptName}」不存在`]
  if (!/^\d{4}$/.test(year)) return [null, '费用所属年份须为四位年份']
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [null, '发生日期格式不正确']
  if (count === null || Number.isNaN(count) || count < 1 || !Number.isInteger(count))
    return [null, '单据张数须为大于 0 的整数']
  if (amount === null) return [null, '含税总额不能为空']
  if (Number.isNaN(amount) || amount <= 0) return [null, '含税总额须为大于 0 的数字']
  if (Number.isNaN(net) || (net !== null && net < 0)) return [null, '不含税总额格式不正确']
  if (net !== null && net > amount) return [null, '不含税总额不能超过含税总额']
  if (vat && vat !== '是' && vat !== '否') return [null, '是否增值税专用发票只能填「是」或「否」']

  return [
    {
      ...emptyReimburseItem(biddingId),
      occurDate: date,
      billCount: count,
      isVatSpecial: vat === '是',
      amount,
      netAmount: net ?? amount,
      shareDeptId: deptId,
      feeYear: year
    },
    ''
  ]
}

/**
 * 解析导入文件：合法行转报销明细（项目名称默认带出费用所属项目），非法行带 Excel 行号返回
 * @param deptTree 部门树，用于公摊部门名称反查
 */
export async function parseShareFile(file: File, deptTree: any[], biddingId: number | null) {
  const rows = await parseImportFile(
    file,
    IMPORT_FIELDS.map((field) => field.label)
  )
  const depts = flattenDepts(deptTree)
  const items: ReimburseItem[] = []
  const errors: string[] = []
  rows.forEach((raw, i) => {
    const [item, err] = toItem(raw, depts, biddingId)
    // 解析结果已去表头，Excel 行号 = 下标 + 2
    if (err) errors.push(`第 ${i + 2} 行：${err}`)
    else if (item) items.push(item)
  })
  return { items, errors }
}
