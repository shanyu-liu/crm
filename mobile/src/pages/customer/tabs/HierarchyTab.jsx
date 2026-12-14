/**
 * HierarchyTab - 上下级客户：上级链（直接上级在前）+ 直接下级，只展示
 * 按用户意见移动端不提供「调整上级」，挂靠调整在后台完成
 */
import { useNavigate } from 'react-router-dom'
import { InfoCard, RecordRow, FoldList } from '../CustomerCard'
import StatusTag from '@/components/common/StatusTag'
import { join } from '@/utils/format'

export default function HierarchyTab({ rows, statusLabels }) {
  const navigate = useNavigate()

  // 两张卡片：上级客户（直接上级在前）/ 下级客户
  const parents = rows.filter((r) => r.relation !== '下级')
  const subs = rows.filter((r) => r.relation === '下级')
  const row = (r) => (
    <RecordRow
      key={`${r.relation}-${r.id}`}
      title={r.name}
      tag={r.relation === '直接上级' ? <StatusTag color="primary">直接上级</StatusTag> : null}
      desc={join(r.customerGrade && `${r.customerGrade} 级`, statusLabels[String(r.customerStatus)], r.industryLine, r.ownerName && `客户经理 ${r.ownerName}`)}
      onClick={() => navigate(`/customer/${r.id}`)}
    />
  )

  return (
    <>
      <InfoCard title="上级客户" count={parents.length}>
        <FoldList list={parents} render={row} empty="未挂靠上级客户" />
      </InfoCard>
      <InfoCard title="下级客户" count={subs.length}>
        <FoldList list={subs} render={row} empty="暂无下级客户" size={10} />
      </InfoCard>
    </>
  )
}