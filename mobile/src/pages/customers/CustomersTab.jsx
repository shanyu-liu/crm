/**
 * CustomersTab - 底部页签「客户」：顶部由子列表的 ListHeader 渲染（搜索 + 筛选 + 新增），
 * 分段切换 客户 / 拜访，新增按当前分段切换（新增客户 / 写拜访）；分段记在地址上
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import CustomerList from '@/pages/customer/CustomerList'
import VisitList from '@/pages/visit/VisitList'

const KINDS = [
  { value: 'customer', label: '客户' },
  { value: 'visit', label: '拜访' }
]

export default function CustomersTab() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'visit' ? 'visit' : 'customer'
  // 只改 tab，保留地址上的其他参数
  const switchTab = (v) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    next.set('tab', v)
    return next
  }, { replace: true })
  const segment = { options: KINDS, value: tab, onChange: switchTab }
  const add = tab === 'visit'
    ? { label: '写拜访', onClick: () => navigate('/visit/new') }
    : { label: '新增客户', onClick: () => navigate('/customer/new') }
  return tab === 'visit'
    ? <VisitList key="visit" embedded segment={segment} add={add} />
    : <CustomerList key="customer" embedded segment={segment} add={add} />
}
