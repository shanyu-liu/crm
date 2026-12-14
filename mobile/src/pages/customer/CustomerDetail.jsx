/**
 * CustomerDetail - 客户详情（卡片式）
 * 顶部概览卡：名称、状态、客户经理 / 行业线 / 所在地；右上「编辑」（审批中锁定）；底部通栏「写拜访」
 * 吸顶页签：资料 / 线索 / 商机 / 拜访 / 关键人 / 上下级，各页签内容都是卡片
 * 编辑走变更审批，在途锁定；数据：GET /admin/crm/customer/relations/:id
 */
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, DotLoading, ErrorBlock, Tabs } from 'antd-mobile'
import { TravelOutline, LockOutline } from 'antd-mobile-icons'
import SubPage from '@/components/layout/SubPage'
import { useRequest } from '@/hooks/useRequest'
import { useDictOptions } from '@/hooks/useDictOptions'
import { getCustomerRelations, getKeyPersonList, customerApprovalLabel, isApprovalLocked, mergeHierarchyCustomers, formatCustomerRegion, CUSTOMER_ENUM } from '@/api/customer'
import CustomerTags from './CustomerTags'
import BasicTab from './tabs/BasicTab'
import RelatedTab from './tabs/RelatedTab'
import VisitTab from './tabs/VisitTab'
import KeyPersonTab from './tabs/KeyPersonTab'
import HierarchyTab from './tabs/HierarchyTab'
import styles from './customer.module.css'

const TABS = ['basic', 'clue', 'opportunity', 'visit', 'keyPerson', 'hierarchy']

/** 概览卡里的一项关键信息 */
const Fact = ({ label, value }) => (
  <div className={styles.fact}>
    <div className={styles.factLabel}>{label}</div>
    <div className={styles.factValue}>{value || '-'}</div>
  </div>
)

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const customerId = Number(id)
  const valid = Number.isFinite(customerId)
  // 当前页签记在地址上：从关联记录返回时停留在原页签
  const tab = TABS.includes(search.get('tab')) ? search.get('tab') : 'basic'
  const [version, setVersion] = useState(0)
  const rel = useRequest(() => getCustomerRelations(customerId).then(({ data }) => data), valid ? `customer-rel/${customerId}/${version}` : null)
  // 关键人数量：详情聚合数据不含关键人，单独查询；关键人增删改后随 version 刷新
  const kp = useRequest(() => getKeyPersonList({ customerId }).then(({ data: d }) => (Array.isArray(d) ? d.length : 0)).catch(() => 0), valid ? `customer-kp-count/${customerId}/${version}` : null)
  const status = useDictOptions(CUSTOMER_ENUM.status)
  const data = rel.data
  const c = data?.customer
  const refresh = () => setVersion((v) => v + 1)

  if (valid && rel.loading && !data) return <SubPage title="客户详情"><div style={{ padding: 48, textAlign: 'center' }}><DotLoading /></div></SubPage>
  if (!c) return <SubPage title="客户详情"><ErrorBlock status="default" title="客户不存在或无权查看" description="" /></SubPage>

  const locked = isApprovalLocked(c)
  const hierarchy = mergeHierarchyCustomers(data.parentCustomers || [], data.subCustomers || [])
  const counts = {
    clue: data.clues?.length || 0,
    opportunity: data.opportunities?.length || 0,
    visit: data.visits?.length || 0,
    keyPerson: kp.data || 0,
    hierarchy: hierarchy.length
  }
  // 页签标题：有数量时数字单独缩小显示
  const titleOf = (label, n) => (n ? <>{label}<span className={styles.tabCount}>{n}</span></> : label)

  return (
    <SubPage
      title="客户详情"
      right={locked
        ? <span className={styles.navLocked}><LockOutline /> {customerApprovalLabel(c)}</span>
        : <Button size="small" fill="none" color="primary" onClick={() => navigate(`/customer/${c.id}/edit`)}>编辑</Button>}
      footer={<Button block size="large" color="primary" shape="rounded" onClick={() => navigate(`/visit/new?customerId=${c.id}`)}><TravelOutline /> 写拜访</Button>}
    >
      <div className={styles.page}>
        <section className={styles.hero} aria-label="客户概览">
          <h2 className={styles.name}>{c.name}</h2>
          <div className={styles.tags}><CustomerTags customer={c} statusLabels={status.labelMap} /></div>
          <div className={styles.facts}>
            <Fact label="客户经理" value={c.ownerName} />
            <Fact label="行业线" value={c.industryLine} />
            <Fact label="所在地" value={formatCustomerRegion(c)} />
          </div>
        </section>

        <Tabs activeKey={tab} onChange={(key) => setSearch({ tab: key }, { replace: true })} className={styles.tabs}>
          <Tabs.Tab key="basic" title="资料" />
          <Tabs.Tab key="clue" title={titleOf('线索', counts.clue)} />
          <Tabs.Tab key="opportunity" title={titleOf('商机', counts.opportunity)} />
          <Tabs.Tab key="visit" title={titleOf('拜访', counts.visit)} />
          <Tabs.Tab key="keyPerson" title={titleOf('关键人', counts.keyPerson)} />
          <Tabs.Tab key="hierarchy" title={titleOf('上下级', counts.hierarchy)} />
        </Tabs>
        {tab === 'basic' && <BasicTab customer={c} statusLabels={status.labelMap} version={version} />}
        {tab === 'clue' && <RelatedTab kind="clue" customerName={c.name} list={data.clues || []} />}
        {tab === 'opportunity' && <RelatedTab kind="opportunity" list={data.opportunities || []} />}
        {tab === 'visit' && <VisitTab customerName={c.name} list={data.visits || []} />}
        {tab === 'keyPerson' && <KeyPersonTab customer={c} onChanged={refresh} />}
        {tab === 'hierarchy' && <HierarchyTab rows={hierarchy} statusLabels={status.labelMap} />}
      </div>
    </SubPage>
  )
}
