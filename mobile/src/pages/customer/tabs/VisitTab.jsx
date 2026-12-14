/**
 * VisitTab - 客户的拜访记录：卡片与「客户拜访」列表同款（ListCard），点击查看详情
 * 「写拜访」入口在详情页底部操作栏（自动带入当前客户）
 */
import { useNavigate } from 'react-router-dom'
import { Empty } from 'antd-mobile'
import ListCard from '@/components/list/ListCard'
import listStyles from '@/components/list/list.module.css'
import { visitTodoState } from '@/pages/visit/visitRules'

/**
 * @param {object} props
 * @param {string} props.customerName 当前客户名称（接口拜访投影不带客户名，卡片标题取它）
 * @param {object[]} props.list
 */
export default function VisitTab({ customerName, list }) {
  const navigate = useNavigate()
  if (!list.length) return <Empty className={listStyles.empty} description="暂无拜访记录" />

  // 卡片写法照搬 VisitList 的 renderItem
  return (
    <ul className={listStyles.list}>
      {list.map((v) => {
        const todo = visitTodoState(v)
        return (
          <li key={v.id}>
            <ListCard
              title={customerName}
              meta={[{ icon: 'calendar', parts: [v.visitDate, v.visitMethod, v.keyContact] }]}
              desc={v.communication || undefined}
              foot={{ name: v.applicant, empty: '暂无申请人', text: todo?.text, tone: todo?.tone }}
              onClick={() => navigate(`/visit/${v.id}`)}
            />
          </li>
        )
      })}
    </ul>
  )
}