/**
 * OpportunityDetail - 商机详情（卡片式）
 * 概览卡：商机名、状态、金额、客户 / 负责人 / 下次跟进，快捷操作 调整状态 / 转招投标；公海商机不放快捷操作
 * 吸底：公海商机为「认领」，其余为「写跟进」
 * 卡片：商机信息（字段编排 opportunity/opportunity_detail/basic_info）、跟进与系统信息、项目信息、跟进记录、审批记录
 * 右上「编辑」；来源线索可跳转线索详情；从公海池进入（?from=sea）或无负责人且非超管时除吸底「认领」外只读，超管仍可编辑
 * 从工作台提醒进入（?from=task）不显示概览卡快捷操作
 */
import { useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Dialog, DotLoading, ErrorBlock, Toast } from 'antd-mobile'
import { CheckOutline, EditSOutline } from 'antd-mobile-icons'
import SubPage from '@/components/layout/SubPage'
import DetailHero from '@/components/detail/DetailHero'
import StatusTag from '@/components/common/StatusTag'
import DetailSection, { DetailItem, DetailLink } from '@/components/detail/DetailSection'
import DynamicDetail from '@/components/detail/DynamicDetail'
import ApprovalRecords from '@/components/detail/ApprovalRecords'
import FollowTimeline from '@/components/biz/FollowTimeline'
import { useRequest } from '@/hooks/useRequest'
import { useUser } from '@/store/userContext'
import { getOpportunityDetail, getFollowList, claimOpportunity, sourceMap, stageTagMap, leadLevelTagMap, mapMultiLabels, BUSINESS_TYPE_OPTIONS, convertStatusMap } from '@/api/opportunity'
import { gradeTagMap } from '@/api/clue'
import { projectFieldRows } from '@admin/views/opportunity/components/projectFieldRows'
import { hasOpportunitySourceClue, sourceClueDisplay, hasOpportunitySourceRef } from '@admin/views/opportunity/components/opportunityTrace'
import { tagColorOf } from '@/utils/tag'
import { formatFiles, shortAmount } from '@/utils/format'
import { isOverdue } from '@/utils/date'
import OpportunityTags from './OpportunityTags'
import { useOpportunityActions } from './useOpportunityActions'
import { canAdjustStage, canClaim, canConvertBidding, canEdit, canVoid, canWriteFollow, convertBiddingText, isConvertPending, nameWithCode, ownerlessReadonly, ownerText, sourceRefLabel, sourceRefText } from './opportunityRules'

const LOC = { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' }
const VALUE_MAPS = { source: Object.fromEntries(Object.entries(sourceMap)) }

/** 编排字段的定制展示（对应后台 #detail:xxx 插槽） */
function renderValue(f, v, o) {
  switch (f.dataKey || f.dictCode) {
    case 'customerId':
      return o.customerName || ''
    case 'customerGrade': {
      const g = gradeTagMap[v]
      return g ? `${g.label} 级` : ''
    }
    case 'leadLevel': {
      const t = leadLevelTagMap[v]
      return t ? t.label : ''
    }
    case 'attachments':
      return formatFiles(v)
    case 'businessTypes':
      return mapMultiLabels(BUSINESS_TYPE_OPTIONS, v)
    case 'relatedTenderUrl':
      return o.biddingId ? nameWithCode(o.biddingName, o.biddingCode, `项目 #${o.biddingId}`) : v || ''
    default:
      return undefined
  }
}

export default function OpportunityDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  // 从公海池进入时只读：不显示编辑、写跟进、调整状态、转招投标、恢复
  const [searchParams] = useSearchParams()
  const fromSea = searchParams.get('from') === 'sea'
  // 从工作台提醒进入只为写跟进：概览卡不放调整状态 / 转招投标
  const fromTask = searchParams.get('from') === 'task'
  // 认领提交中：防止重复点击
  const [claiming, setClaiming] = useState(false)
  const oppId = Number(id)
  const valid = Number.isFinite(oppId)
  const detail = useRequest(() => getOpportunityDetail(oppId).then(({ data }) => data), valid ? `opp/${oppId}` : null)
  const follows = useRequest(() => getFollowList(oppId).then(({ data }) => (Array.isArray(data) ? data : data?.list || [])).catch(() => []), valid ? `opp-follow/${oppId}` : null)
  const refresh = () => {
    detail.reload()
    follows.reload()
  }
  const actions = useOpportunityActions(refresh)
  const { profile } = useUser()
  const o = detail.data

  if (valid && detail.loading && !o) return <SubPage title="商机详情"><div style={{ padding: 48, textAlign: 'center' }}><DotLoading /></div></SubPage>
  if (!o) return <SubPage title="商机详情"><ErrorBlock status="default" title="商机不存在或无权查看" description="" /></SubPage>

  const stage = stageTagMap[o.stage]
  const voided = o.stage === 8
  // 公海只读：URL 带 from=sea，或从其他入口进入但商机无负责人且当前用户非超管
  const readonly = fromSea || ownerlessReadonly(o, profile) || !!o.readOnlyAccess
  // 公海商机只能认领（吸底），概览卡不放快捷操作
  const claimable = canClaim(o)
  // 认领公海商机（确认文案与公海池同口径）；认领后去掉 from=sea，回到可操作的详情
  const claim = async () => {
    if (claiming) return
    const ok = await Dialog.confirm({ content: `确认认领商机「${o.name}」吗？认领后将成为您的商机` })
    if (!ok) return
    setClaiming(true)
    try {
      await claimOpportunity(o.id)
      Toast.show({ content: '认领成功', icon: 'success' })
      if (fromSea) navigate(`/opportunity/${o.id}`, { replace: true })
      // 成功后保持不可点，详情刷新回来后商机不在公海，吸底切为「写跟进」
    } catch {
      // 请求层已提示失败原因
      setClaiming(false)
    }
    // 成功后刷新为可操作的详情；失败时刷新，避免已被他人认领仍显示「认领」
    refresh()
  }
  const heroActions = readonly || claimable
    ? []
    : voided
      ? [{ key: 'restore', text: '恢复商机', primary: true, onClick: () => actions.restore(o) }]
      : [
          ...(canAdjustStage(o) ? [{ key: 'stage', text: '调整状态', onClick: () => actions.adjustStage(o) }] : []),
          ...(canConvertBidding(o) ? [{ key: 'bid', text: convertBiddingText(o), disabled: isConvertPending(o), onClick: () => actions.toBidding(o) }] : []),
          ...(canVoid(o) ? [{ key: 'void', text: '作废', onClick: () => actions.voidOpp(o) }] : [])
        ]
  // 已转招投标 / 转招投标审批中 / 作废时不能写跟进
  const canFollow = !readonly && canWriteFollow(o)
  // 编辑：非只读时按状态判断；超管从公海池进入也可编辑（仅查看权限时除外）
  const editable = canEdit(o) && (!readonly || (!!profile?.isAdmin && !o.readOnlyAccess))
  const overdue = isOverdue(o.nextFollowTime)

  return (
    <SubPage
      title="商机详情"
      right={editable ?<Button size="small" fill="none" color="primary" onClick={() => navigate(`/opportunity/${o.id}/edit`)}>编辑</Button> : null}
      footer={
        claimable
          ? <Button block size="large" color="primary" shape="rounded" loading={claiming} disabled={claiming} onClick={claim}><CheckOutline /> 认领</Button>
          : canFollow
            ? <Button block size="large" color="primary" shape="rounded" onClick={() => actions.follow(o)}><EditSOutline /> 写跟进</Button>
            : null
      }
    >
      <DetailHero
        title={o.name}
        smallTitle
        tags={<OpportunityTags opp={o} />}
        highlight={shortAmount(o.budget)}
        facts={[
          { label: '客户', value: o.customerName },
          { label: '负责人', value: ownerText(o) },
          { label: '下次跟进', value: o.nextFollowTime ? <span style={overdue ? { color: 'var(--danger)' } : undefined}>{String(o.nextFollowTime).slice(5, 16)}</span> : '未安排' }
        ]}
        actions={fromTask ? [] : heroActions}
      />

      <DetailSection title="商机信息">
        <DynamicDetail loc={LOC} entity={o} valueMaps={VALUE_MAPS} hiddenCodes={['budget']} renderValue={(f, v) => renderValue(f, v, o)} />
      </DetailSection>

      <DetailSection title="跟进与系统信息">
        {hasOpportunitySourceClue(o) && (
          <DetailItem label="来源线索" value={o.sourceClueId ? <DetailLink onClick={() => navigate(`/clue/${o.sourceClueId}`)}>{sourceClueDisplay(o)}</DetailLink> : sourceClueDisplay(o)} />
        )}
        {hasOpportunitySourceClue(o) && <DetailItem label="来源线索编号" value={o.sourceClueCode} />}
        {hasOpportunitySourceRef(o) && <DetailItem label={sourceRefLabel(o)} value={sourceRefText(o)} />}
        <DetailItem label="商机编号" value={o.code} />
        <DetailItem label="客户编号" value={o.customerCode} />
        <DetailItem label="负责人" value={ownerText(o)} />
        <DetailItem label="负责人工号" value={o.ownerCode} />
        <DetailItem label="负责人所属部门" value={o.ownerDeptName} />
        <DetailItem label="创建人" value={o.creatorName} />
        <DetailItem label="创建人工号" value={o.creatorCode} />
        <DetailItem label="创建时间" value={o.createTime} />
        <DetailItem label="更新时间" value={o.updateTime} />
        <DetailItem label="商机状态" value={stage ? <StatusTag color={tagColorOf(stage.tagType)}>{stage.label}</StatusTag> : ''} />
        <DetailItem label="转化状态" value={convertStatusMap[o.convertStatus] || ''} />
        <DetailItem label="下次跟进" value={o.nextFollowTime ? <span style={isOverdue(o.nextFollowTime) ? { color: 'var(--danger)' } : undefined}>{o.nextFollowTime}</span> : ''} />
        {o.stage === 8 && <DetailItem label="作废原因" value={o.voidReason} />}
      </DetailSection>

      {projectFieldRows(o).length > 0 && (
        <DetailSection title="项目信息">
          {projectFieldRows(o).map((r, i) => (
            <DetailItem key={`${r.label}-${i}`} label={r.label} value={[r.value && r.value !== '-' ? r.value : '', r.file ? `附件：${r.file}` : ''].filter(Boolean).join('\n')} />
          ))}
        </DetailSection>
      )}

      <DetailSection title="跟进记录" count={follows.data?.length}>
        {follows.loading && !follows.data ? <DotLoading /> : (
          <FollowTimeline list={follows.data || []} renderTag={(f) => stageTagMap[f.stage] && <StatusTag color={tagColorOf(stageTagMap[f.stage].tagType)}>{stageTagMap[f.stage].label}</StatusTag>} />
        )}
      </DetailSection>

      <ApprovalRecords entityType="opportunity" entityId={o.id} version={o.updateTime} />
      <div style={{ height: 16 }} />
      {actions.sheets}
    </SubPage>
  )
}
