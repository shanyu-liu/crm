/**
 * LeadsTab - 底部页签「线索」或「商机」（同一结构，kind 区分）
 * 顶部由子列表的 ListHeader 渲染：搜索 + 筛选 + 新增，下方分段切换三个视图：
 *   我的（我负责的，管理者可在筛选里看下属的 / 已作废）｜公海池（无负责人，可认领）｜待分配（仅管理者）
 * 视图记在地址上，进详情再返回停留原处
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useScope } from '@/hooks/useScope'
import ClueList from '@/pages/clue/ClueList'
import ClueAssign from '@/pages/clue/ClueAssign'
import ClueSea from '@/pages/clue/ClueSea'
import OpportunityList from '@/pages/opportunity/OpportunityList'
import OpportunityAssign from '@/pages/opportunity/OpportunityAssign'
import OpportunitySea from '@/pages/opportunity/OpportunitySea'

const META = {
  clue: { add: '/clue/new', addLabel: '新增线索', List: ClueList, Assign: ClueAssign, Sea: ClueSea },
  opportunity: { add: '/opportunity/new', addLabel: '新增商机', List: OpportunityList, Assign: OpportunityAssign, Sea: OpportunitySea }
}

/**
 * @param {object} props
 * @param {'clue'|'opportunity'} props.kind
 */
export default function LeadsTab({ kind }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const s = useScope()
  const meta = META[kind]
  const views = [
    { value: 'mine', label: '我的' },
    { value: 'sea', label: '公海池' },
    ...(s.isManager ? [{ value: 'assign', label: '待分配' }] : [])
  ]
  const raw = params.get('scope')
  // 「待分配」仅管理者可见：权限数据就绪前先不挂载，避免无权限的人先发出请求、看到数据，也避免管理者刷新后被误判回「我的」
  const waitAssign = raw === 'assign' && !s.ready
  const view = views.some((x) => x.value === raw) ? raw : 'mine'
  const { List, Assign, Sea } = meta

  // 只改 scope，保留地址上的其他参数
  const switchView = (v) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    next.set('scope', v)
    return next
  }, { replace: true })
  const segment = { options: views, value: view, onChange: switchView }
  const add = { label: meta.addLabel, onClick: () => navigate(meta.add) }
  const shared = { embedded: true, segment, add }

  if (waitAssign) return null
  if (view === 'assign') return <Assign key={`${kind}-assign`} {...shared} />
  if (view === 'sea') return <Sea key={`${kind}-sea`} {...shared} />
  return <List key={`${kind}-mine`} {...shared} scopeInfo={s} />
}
