/**
 * ListSearch - 列表搜索二级页（与工作台「写跟进 · 选择对象」一致）：返回栏「搜索」+ 搜索框 + 右侧「搜索」按钮
 * 与点「+」进新增页一样走独立路由、直接切页；点「搜索」后结果就地显示在本页（复用来源列表的卡片），点返回才回到列表
 * 搜索词记在地址上：从结果进详情再返回，结果仍在
 */
import { useMemo } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useScope } from '@/hooks/useScope'
import { ListSearchContext } from '@/components/list/ListSearchContext'
import ClueList from '@/pages/clue/ClueList'
import ClueSea from '@/pages/clue/ClueSea'
import ClueAssign from '@/pages/clue/ClueAssign'
import OpportunityList from '@/pages/opportunity/OpportunityList'
import OpportunitySea from '@/pages/opportunity/OpportunitySea'
import OpportunityAssign from '@/pages/opportunity/OpportunityAssign'
import CustomerList from '@/pages/customer/CustomerList'
import VisitList from '@/pages/visit/VisitList'

// 地址上的来源列表标识属于外部输入，只认白名单；manager 表示仅管理者可用（待分配）
const LISTS = {
  'clue-mine-kw': { Comp: ClueList },
  'clue-sea-kw': { Comp: ClueSea },
  'clue-assign-kw': { Comp: ClueAssign, manager: true },
  'opp-mine-kw': { Comp: OpportunityList },
  'opp-sea-kw': { Comp: OpportunitySea },
  'opp-assign-kw': { Comp: OpportunityAssign, manager: true },
  'customer-kw': { Comp: CustomerList },
  'visit-kw': { Comp: VisitList }
}
// 地址上的搜索词同为外部输入：去首尾空格并限长
const MAX_KW = 50

export default function ListSearch() {
  const [params, setParams] = useSearchParams()
  const scope = useScope()
  const listKey = params.get('key')
  const entry = listKey && Object.hasOwn(LISTS, listKey) ? LISTS[listKey] : null
  const keyword = (params.get('kw') || '').trim().slice(0, MAX_KW)

  // 提交的搜索词写到地址上（替换当前记录，不多出历史）；清空即回到等待输入
  const ctx = useMemo(() => ({
    keyword,
    setKeyword: (v) => setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (v) next.set('kw', v)
      else next.delete('kw')
      return next
    }, { replace: true })
  }), [keyword, setParams])

  // 直接打开地址、来源列表不认识时回工作台
  if (!entry) return <Navigate to="/" replace />
  // 「待分配」仅管理者可用：权限数据就绪前不挂载，避免无权限的人先发出请求
  if (entry.manager && !scope.ready) return null
  if (entry.manager && !scope.isManager) return <Navigate to="/" replace />

  const { Comp } = entry
  return (
    <ListSearchContext.Provider value={ctx}>
      <Comp scopeInfo={scope} />
    </ListSearchContext.Provider>
  )
}