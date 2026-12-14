/**
 * GlobalSearch - 全局搜索：一个搜索框同时搜线索（所属客户）、商机（名称）、客户（名称）
 * mode=follow 时用于「写跟进」：点结果直接弹出跟进表单，写完留在搜索页
 */
import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, DotLoading, Empty, SearchBar, Toast } from 'antd-mobile'
import StatusTag from '@/components/common/StatusTag'
import SubPage from '@/components/layout/SubPage'
import FollowSheet from '@/components/biz/FollowSheet'
import { useRequest } from '@/hooks/useRequest'
import { getClueList, addClueFollow } from '@/api/clue'
import { getOpportunityList, addFollow } from '@/api/opportunity'
import { getCustomerList } from '@/api/customer'
import { useUser } from '@/store/userContext'
import { canWriteFollow } from '@/pages/opportunity/opportunityRules'
import { canWriteFollow as canWriteClueFollow } from '@/pages/clue/clueRules'
import styles from './search.module.css'

const SIZE = 8

/** 三类并行搜索，单类失败不影响其他 */
async function searchAll(kw, withCustomer) {
  const safe = (p) => p.then(({ data }) => data?.list || []).catch(() => [])
  const [clues, opps, customers] = await Promise.all([
    safe(getClueList({ validStatus: 1, customerUnitName: kw, page: 1, pageSize: SIZE })),
    safe(getOpportunityList({ name: kw, page: 1, pageSize: SIZE })),
    withCustomer ? safe(getCustomerList({ name: kw, page: 1, pageSize: SIZE })) : Promise.resolve([])
  ])
  return { clues, opps, customers }
}

/** 结果分组 */
function Group({ title, list, render }) {
  if (!list.length) return null
  return (
    <section className={styles.group} aria-label={title}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <ul className={styles.list}>{list.map(render)}</ul>
    </section>
  )
}

export default function GlobalSearch() {
  const navigate = useNavigate()
  const { profile } = useUser()
  const [params] = useSearchParams()
  const followMode = params.get('mode') === 'follow'
  // input 为输入框内容，kw 为已提交的搜索词（点「搜索」按钮或键盘搜索键时提交）
  const [input, setInput] = useState('')
  const [kw, setKw] = useState('')
  const [target, setTarget] = useState(null)
  const inputRef = useRef(null)
  // 提交时收起键盘：点按钮在 iOS 上不会自动失焦
  const submit = () => {
    inputRef.current?.blur()
    setKw(input.trim())
  }
  const { data, loading } = useRequest(() => searchAll(kw, !followMode), kw ? `search/${followMode}/${kw}` : null)
  const r = data || { clues: [], opps: [], customers: [] }
  const empty = data && !r.clues.length && !r.opps.length && !r.customers.length

  // 点结果：写跟进模式先校验能否写跟进（规则同商机、线索详情），可写才弹跟进表单；非写跟进模式进详情
  const open = (kind, item) => {
    if (!followMode) return navigate(`/${kind}/${item.id}`)
    if (kind === 'opportunity' && !canWriteFollow(item)) {
      Toast.show({ content: '当前商机不可写跟进' })
      return
    }
    if (kind === 'clue' && !canWriteClueFollow(item, profile)) {
      Toast.show({ content: '当前线索不可写跟进' })
      return
    }
    setTarget({ kind, item })
  }
  const row = (kind, title, sub, tag) => (item) => (
    <li key={`${kind}-${item.id}`}>
      <button type="button" className={styles.row} onClick={() => open(kind, item)}>
        <span className={styles.rowMain}>
          <span className={styles.rowTitle}>{title(item)}</span>
          <span className={styles.rowSub}>{sub(item)}</span>
        </span>
        {tag && <StatusTag color="primary">{tag}</StatusTag>}
      </button>
    </li>
  )

  return (
    <SubPage title={followMode ? '写跟进 · 选择对象' : '搜索'}>
      <div className={styles.bar}>
        <SearchBar
          ref={inputRef}
          className={styles.search}
          autoFocus
          value={input}
          onChange={setInput}
          placeholder={followMode ? '搜线索 / 商机' : '搜线索 / 商机 / 客户'}
          onSearch={submit}
          onClear={() => { setInput(''); setKw('') }}
        />
        <Button size="small" color="primary" onClick={submit}>搜索</Button>
      </div>
      {!kw && <p className={styles.tip}>输入名称后点「搜索」</p>}
      {kw && loading && !data && <div className={styles.tip}><DotLoading /> 搜索中</div>}
      {empty && <Empty description="没有找到相关记录" />}
      <Group title="线索" list={r.clues} render={row('clue', (c) => c.customerUnitName || c.customerName, (c) => [c.code, c.ownerName].filter(Boolean).join(' · '), followMode && '写跟进')} />
      <Group title="商机" list={r.opps} render={row('opportunity', (o) => o.name, (o) => [o.customerName, o.ownerName].filter(Boolean).join(' · '), followMode && '写跟进')} />
      <Group title="客户" list={r.customers} render={row('customer', (c) => c.name, (c) => [c.code, c.ownerName].filter(Boolean).join(' · '))} />

      <FollowSheet
        visible={!!target}
        subtitle={target && (target.kind === 'clue' ? target.item.customerUnitName || target.item.customerName : target.item.name)}
        onClose={() => setTarget(null)}
        onSubmit={async (form) => {
          if (target.kind === 'clue') await addClueFollow({ clueId: target.item.id, ...form })
          else await addFollow({ opportunityId: target.item.id, ...form })
        }}
      />
    </SubPage>
  )
}
