/**
 * 商机项目类型联动字段组只读行：商机详情、待分配/公海池详情共用。
 * 字段、顺序、标签照录入组件 SupportProjectFields / CompactProjectFields，改录入组件时同步改这里。
 *
 * 返回行数据而非组件：ElDescriptions 只收集直接子级的 ElDescriptionsItem，
 * 包一层有状态组件首帧拿不到 subTree，字段会整块不渲染。
 */
import {
  mapMultiLabels,
  LABOR_SERVICE_OPTIONS,
  SERVICE_POST_OPTIONS,
  SUBCONTRACT_OPTIONS,
  ECONOMIC_RESP_OPTIONS,
  type Opportunity
} from '@/api/opportunity'

export interface ProjectFieldRow {
  label: string
  value: string
  /** 附件文件名：有值时渲染为可点击预览的链接，value 为空则只显示附件 */
  file?: string
  /** 占满整行（两列布局下 span=2） */
  wide?: boolean
}

const ECONOMIC_RESP_MAP: Record<number, string> = Object.fromEntries(
  ECONOMIC_RESP_OPTIONS.map((o) => [o.value, o.label])
)

/** 省市级联多选值 [['广东省','广州市'], ...] 转可读文本 */
function formatLocations(locations?: string[][]) {
  if (!locations || !locations.length) return '-'
  return locations.map((path) => path.join('/')).join('、')
}

const text = (v: unknown) => (v === undefined || v === null || v === '' ? '-' : String(v))

export function projectFieldRows(d: Opportunity | null | undefined): ProjectFieldRow[] {
  if (!d) return []
  const rows: ProjectFieldRow[] = []
  const s = d.supportFields
  if (d.businessTypes?.includes(1)) {
    rows.push(
      {
        label: '业务类型',
        value: mapMultiLabels(LABOR_SERVICE_OPTIONS, s?.laborServiceTypes),
        wide: true
      },
      {
        label: '服务岗位类型',
        value: mapMultiLabels(SERVICE_POST_OPTIONS, s?.servicePostTypes),
        wide: true
      },
      { label: '需求人员总规模', value: text(s?.staffScale) },
      { label: '人员到岗周期要求', value: text(s?.arrivalPeriod) },
      { label: '服务合同周期', value: text(s?.serviceContractPeriod), wide: true },
      { label: '社保公积金缴纳要求', value: text(s?.socialSecurityReq), wide: true },
      { label: '薪酬福利标准', value: text(s?.salaryStandard), wide: true },
      { label: '人员管理要求', value: text(s?.staffMgmtReq), wide: true },
      { label: '项目服务地点', value: formatLocations(s?.serviceLocations), wide: true },
      { label: '要求驻点服务人数', value: text(s?.stationedStaffCount), wide: true }
    )
  }
  const c = d.compactFields
  if (d.businessTypes?.includes(2)) {
    const qualityFile = c?.qualityStandardFile || undefined
    // 有附件时文本为空不补「-」，只显示附件
    const quality = qualityFile ? c?.qualityStandard || '' : text(c?.qualityStandard)
    const listFile = c?.engineeringListFile || undefined
    rows.push(
      {
        label: '业务类型',
        value: mapMultiLabels(SUBCONTRACT_OPTIONS, c?.subcontractTypes),
        wide: true
      },
      { label: '项目地点', value: formatLocations(c?.projectLocations), wide: true },
      { label: '项目总工期', value: text(c?.totalDuration) },
      // 录入为附件上传（原型仅记文件名）
      { label: '核心工程量清单', value: listFile ? '' : '-', file: listFile },
      // 录入为文本 + 附件，一并展示
      { label: '工程质量验收标准', value: quality, file: qualityFile, wide: true },
      {
        label: '经济责任承担',
        value: ECONOMIC_RESP_MAP[c?.economicResponsibility ?? 0] || '-',
        wide: true
      }
    )
  }
  return rows
}
