/**
 * RelatedTab - 客户关联线索 / 关联商机：卡片与「我的线索」「我的商机」列表同款（ListCard），点击进入对应详情
 * 线索：标题 / 状态 chip / 区域 · 来源 / 负责人 · 最近跟进；商机：名称 / 阶段 + 转化状态 / 金额 / 客户 · 来源 / 负责人 · 下次跟进
 */
import { useNavigate } from 'react-router-dom'
import { Empty } from 'antd-mobile'
import ListCard from '@/components/list/ListCard'
import listStyles from '@/components/list/list.module.css'
import { shortAmount } from '@/utils/format'
import { sourceTypeMap } from '@/api/clue'
import { ClueStatusTag } from '@/pages/clue/clueHelpers'
import { clueTitle, clueRegion } from '@/pages/clue/clueRules'
import { OppStatusTag } from '@/pages/opportunity/OpportunityTags'
import { ownerText, oppFollowFoot } from '@/pages/opportunity/opportunityRules'

// 商机阶段：作废
const STAGE_VOID = 8

/** 线索卡片底栏：与线索列表同口径（负责人 · 最近跟进） */
const clueFoot = (c) => ({
  name: c.ownerName,
  text: c.recentFollowTime ? `最近跟进 ${String(c.recentFollowTime).slice(5, 16)}` : '暂未跟进'
})

/**
 * @param {object} props
 * @param {'clue'|'opportunity'} props.kind
 * @param {object[]} props.list
 * @param {string} [props.customerName] 当前客户名；线索卡片标题优先取它（与线索列表的 clueTitle 同源），接口不冗余投影客户单位名
 */
export default function RelatedTab({ kind, list, customerName }) {
  const navigate = useNavigate()
  if (!list.length) {
    return <Empty className={listStyles.empty} description={kind === 'clue' ? '暂无关联线索' : '暂无关联商机'} />
  }

  // 卡片写法照搬 ClueList / OpportunityList 的 renderItem
  const renderItem = (r) => {
    const open = () => navigate(`/${kind}/${r.id}`)
    if (kind === 'clue') {
      return (
        <ListCard
          title={customerName || clueTitle(r)}
          tag={<ClueStatusTag clue={r} />}
          meta={[{ icon: 'pin', parts: [clueRegion(r), sourceTypeMap[r.sourceType]] }]}
          foot={clueFoot(r)}
          onClick={open}
        />
      )
    }
    const isVoid = r.stage === STAGE_VOID
    return (
      <ListCard
        title={r.name}
        tag={<OppStatusTag opp={r} />}
        amount={shortAmount(r.budget)}
        // 接口投影里的 source 已是来源文案
        meta={[{ icon: 'building', parts: [r.customerName, r.source] }]}
        desc={isVoid && r.voidReason ? `作废原因：${r.voidReason}` : undefined}
        foot={{ name: r.ownerName, empty: ownerText(r), ...oppFollowFoot(r, isVoid) }}
        onClick={open}
      />
    )
  }

  return (
    <ul className={listStyles.list}>
      {list.map((r) => <li key={r.id}>{renderItem(r)}</li>)}
    </ul>
  )
}