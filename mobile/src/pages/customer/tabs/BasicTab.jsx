/**
 * BasicTab - 客户基本信息（字段编排 customer/customer_detail/basic_info）+ 非国企补充信息 + 客户需求信息 + 审批记录
 * 只展示，修改走「编辑」（变更审批）
 */
import StatusTag from '@/components/common/StatusTag'
import DetailSection, { DetailItem } from '@/components/detail/DetailSection'
import DynamicDetail from '@/components/detail/DynamicDetail'
import ApprovalRecords from '@/components/detail/ApprovalRecords'
import { useDictOptions } from '@/hooks/useDictOptions'
import { gradeTagMap, customerApprovalLabel, formatCustomerRegion, isNonSoeCategory, CUSTOMER_ENUM } from '@/api/customer'
import { formatFiles } from '@/utils/format'

const BASIC = { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' }
const NON_SOE = { menu: 'customer', subPage: 'customer_detail', subModule: 'non_soe_info' }
const STATUS_COLOR = { 1: 'default', 2: 'success' }

/** 协同归属文本：名字（部门）+ 本应归属人标记 */
const assigneesText = (list) =>
  (list || []).map((a) => `${a.name || (a.type === 'dept' ? '部门' : '人员') + a.id}${a.isExpectedOwner ? '（本应归属人）' : ''}`).join('、')

/** 基本信息字段定制展示（对应后台 #detail:xxx 插槽） */
function basicValue(f, v, c, statusLabels, sourceLabels) {
  switch (f.dataKey || f.dictCode) {
    case 'customerStatus':
      return statusLabels[String(v)] ? <StatusTag color={STATUS_COLOR[v] || 'default'}>{statusLabels[String(v)]}</StatusTag> : ''
    case 'customerGrade': {
      const g = gradeTagMap[v]
      return g ? `${g.label} 级` : ''
    }
    case 'approvalStatus':
      return customerApprovalLabel(c)
    case 'region':
      return formatCustomerRegion(c)
    case 'departmentId':
      return c.departmentName || ''
    case 'ownerId':
      return c.ownerName || ''
    case 'assignees':
      return c.assigneesText || assigneesText(c.assignees)
    case 'deliveryOwnerIds':
      return c.deliveryOwnerNames || ''
    case 'parentId':
      return c.parentName || ''
    case 'source':
      return sourceLabels[String(v)] || ''
    default:
      return undefined
  }
}

export default function BasicTab({ customer: c, statusLabels, version }) {
  const source = useDictOptions(CUSTOMER_ENUM.source)
  return (
    <>
      <DetailSection title="基本信息">
        <DynamicDetail loc={BASIC} entity={c} renderValue={(f, v) => basicValue(f, v, c, statusLabels, source.labelMap)} />
        <DetailItem label="客户编号" value={c.code} />
        <DetailItem label="上级客户编号" value={c.parentCode} />
        <DetailItem label="部门编码" value={c.departmentCode} />
        <DetailItem label="创建时间" value={c.createTime} />
        <DetailItem label="更新时间" value={c.updateTime} />
      </DetailSection>

      {isNonSoeCategory(c.category) && (
        <DetailSection title="非国企补充信息">
          <DynamicDetail loc={NON_SOE} entity={c} linkage renderValue={(f, v) => (f.fieldType === 'file' ? formatFiles(v) : undefined)} />
        </DetailSection>
      )}

      <DetailSection title="客户需求信息">
        <DetailItem label="人力资源服务业务需求" value={c.hrServiceDemand} />
        <DetailItem label="资金预算情况" value={c.budgetInfo} />
        <DetailItem label="竞争情况" value={c.competitionInfo} />
        <DetailItem label="合作情况" value={c.cooperationInfo} />
        <DetailItem label="附件" value={formatFiles(c.attachments)} />
      </DetailSection>

      <ApprovalRecords entityType="customer" entityId={c.id} version={version} />
    </>
  )
}
