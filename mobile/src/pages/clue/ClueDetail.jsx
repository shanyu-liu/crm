/**
 * ClueDetail - 线索详情（卡片式）
 * 概览卡：客户名、状态、区域 / 来源 / 负责人，快捷操作 转商机 / 作废；已作废线索为 恢复有效；公海线索不放快捷操作
 * 吸底：公海线索为「认领」，其余为「写跟进」
 * 卡片：线索信息（字段编排 clue/clue_list/clue_detail）、跟进记录、审批记录
 * 右上「编辑」；已转化 / 作废 / 审批中的线索不可编辑；从公海池进入（?from=sea）除吸底「认领」外只读，超管仍可编辑
 * 从工作台提醒进入（?from=task）不显示概览卡快捷操作
 */
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Dialog, DotLoading, ErrorBlock, Toast } from 'antd-mobile'
import { CheckOutline, EditSOutline } from 'antd-mobile-icons'
import SubPage from '@/components/layout/SubPage'
import DetailHero from '@/components/detail/DetailHero'
import DetailSection, { DetailLink } from '@/components/detail/DetailSection'
import DynamicDetail from '@/components/detail/DynamicDetail'
import ApprovalRecords from '@/components/detail/ApprovalRecords'
import FollowTimeline from '@/components/biz/FollowTimeline'
import FollowSheet from '@/components/biz/FollowSheet'
import ReasonSheet from '@/components/biz/ReasonSheet'
import StatusTag from '@/components/common/StatusTag'
import { useRequest } from '@/hooks/useRequest'
import { useUser } from '@/store/userContext'
import { formatRefLabel } from '@admin/utils/businessCode'
import { getClueDetail, getClueFollowList, addClueFollow, voidClue, restoreClue, claimClue, clueConvertStateOf, sourceTypeMap } from '@/api/clue'
import { tagColorOf } from '@/utils/tag'
import { formatFiles, formatRegion } from '@/utils/format'
import { ClueTags } from './clueHelpers'
import { canClaim, canConvert, canEdit, canVoid, canWriteFollow, clueTitle, clueRegion, convertText } from './clueRules'

const LOC = { menu: 'clue', subPage: 'clue_list', subModule: 'clue_detail' }
// 已在概览卡里的字段不在信息卡里重复
const HIDDEN = ['customerId', 'customerGrade', 'convertStatus', 'validStatus']

/** 详情字段的定制展示（对应后台 #detail:xxx 插槽） */
function renderValue(f, v, c, navigate) {
  switch (f.dataKey || f.dictCode) {
    case 'regionPath':
      return formatRegion(v)
    case 'attachments':
      return formatFiles(v)
    case 'source':
      return sourceTypeMap[c.sourceType] || ''
    case 'sourceRef':
      if (!c.sourceRefId) return ''
      return `${c.sourceType === 4 ? '招投标项目：' : '合同：'}${formatRefLabel({ id: c.sourceRefId, code: c.sourceRefCode, name: c.sourceRefName }, c.sourceType === 4 ? '项目' : '合同')}`
    case 'convertedOpportunity':
      if (!c.convertedOpportunityId) return ''
      return (
        <DetailLink onClick={() => navigate(`/opportunity/${c.convertedOpportunityId}`)}>
          {formatRefLabel({ id: c.convertedOpportunityId, code: c.convertedOpportunityCode, name: c.convertedOpportunityName }, '商机')}
        </DetailLink>
      )
    default:
      return undefined
  }
}

export default function ClueDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useUser()
  // 从公海池进入时只读：不显示编辑、写跟进、转商机
  const [searchParams] = useSearchParams()
  const fromSea = searchParams.get('from') === 'sea'
  // 从工作台提醒进入只为写跟进：概览卡不放转商机
  const fromTask = searchParams.get('from') === 'task'
  const [followOpen, setFollowOpen] = useState(false)
  const [voidOpen, setVoidOpen] = useState(false)
  // 认领提交中：防止重复点击
  const [claiming, setClaiming] = useState(false)
  const clueId = Number(id)
  const detail = useRequest(() => getClueDetail(clueId).then(({ data }) => data), Number.isFinite(clueId) ? `clue/${clueId}` : null)
  const follows = useRequest(() => getClueFollowList(clueId).then(({ data }) => data?.list || data || []).catch(() => []), Number.isFinite(clueId) ? `clue-follow/${clueId}` : null)
  const c = detail.data

  if (detail.loading && !c) return <SubPage title="线索详情"><div style={{ padding: 48, textAlign: 'center' }}><DotLoading /></div></SubPage>
  if (!c) return <SubPage title="线索详情"><ErrorBlock status="default" title="线索不存在或无权查看" description="" /></SubPage>

  const convert = clueConvertStateOf(c)
  // 仅凭线索分配查看范围只读查看（D75）：不显示编辑、写跟进、转商机、作废；判定由服务端详情接口给出
  const readOnly = !!c.readOnlyAccess
  // 作废 / 转商机审批中不能写跟进
  const canFollow = !fromSea && !readOnly && canWriteFollow(c, profile)
  // 恢复有效（二次确认，与 Web 端线索列表同口径）
  const restore = async () => {
    const ok = await Dialog.confirm({ content: `确定将线索「${clueTitle(c)}」恢复为有效吗？` })
    if (!ok) return
    try {
      await restoreClue(c.id)
      Toast.show({ content: '已恢复有效', icon: 'success' })
      detail.reload()
    } catch {
      // 请求层已提示；刷新详情，避免状态已被他人改动时仍显示旧按钮
      detail.reload()
    }
  }
  // 认领公海线索（与公海池列表同口径）；认领后去掉 from=sea，回到可操作的详情
  const claim = async () => {
    if (claiming) return
    const ok = await Dialog.confirm({ content: `确认认领线索「${clueTitle(c)}」吗？认领后由你负责跟进` })
    if (!ok) return
    setClaiming(true)
    try {
      await claimClue(c.id)
      Toast.show({ content: '认领成功', icon: 'success' })
      if (fromSea) navigate(`/clue/${c.id}`, { replace: true })
      // 成功后保持不可点，详情刷新回来后线索不在公海，吸底切为「写跟进」
      detail.reload()
    } catch {
      // 请求层已提示；刷新详情，避免已被他人认领时仍停留在公海状态
      setClaiming(false)
      detail.reload()
    }
  }
  // 公海线索只能认领（吸底），概览卡不放快捷操作；从公海池进入的其他线索只读；已作废：恢复有效；否则：转商机 / 作废
  const claimable = canClaim(c)
  const actions = claimable || fromSea || readOnly
    ? []
    : c.validStatus === 2
        ? [{ key: 'restore', text: '恢复有效', onClick: restore }]
        : [
            ...(canConvert(c) ? [{ key: 'convert', text: convertText(c), onClick: () => navigate(`/clue/${c.id}/convert`) }] : []),
            ...(canVoid(c) ? [{ key: 'void', text: '作废', onClick: () => setVoidOpen(true) }] : [])
          ]

  return (
    <SubPage
      title="线索详情"
      right={(!fromSea || !!profile?.isAdmin) && !readOnly && canEdit(c, profile) ?<Button size="small" fill="none" color="primary" onClick={() => navigate(`/clue/${c.id}/edit`)}>编辑</Button> : null}
      footer={
        claimable
          ? <Button block size="large" color="primary" shape="rounded" loading={claiming} disabled={claiming} onClick={claim}><CheckOutline /> 认领</Button>
          : canFollow
            ? <Button block size="large" color="primary" shape="rounded" onClick={() => setFollowOpen(true)}><EditSOutline /> 写跟进</Button>
            : null
      }
    >
      <DetailHero
        title={clueTitle(c)}
        tags={
          <>
            <ClueTags clue={c} />
            {convert && <StatusTag color={tagColorOf(convert.tagType)}>{convert.label}</StatusTag>}
          </>
        }
        facts={[
          { label: '区域', value: clueRegion(c) },
          { label: '来源', value: sourceTypeMap[c.sourceType] },
          { label: '负责人', value: c.ownerName || (c.assignStatus === 1 ? '待分配' : '公海') }
        ]}
        actions={fromTask ? [] : actions}
      />

      <DetailSection title="线索信息">
        <DynamicDetail loc={LOC} entity={c} hiddenCodes={HIDDEN} renderValue={(f, v) => renderValue(f, v, c, navigate)} />
      </DetailSection>

      <DetailSection title="跟进记录" count={follows.data?.length}>
        {follows.loading && !follows.data ? <DotLoading /> : <FollowTimeline list={follows.data || []} />}
      </DetailSection>

      <ApprovalRecords entityType="clue" entityId={c.id} version={detail.data?.updateTime} />
      <div style={{ height: 16 }} />

      <FollowSheet
        visible={followOpen}
        subtitle={clueTitle(c)}
        onClose={() => setFollowOpen(false)}
        onSubmit={async (form) => {
          await addClueFollow({ clueId: c.id, ...form })
          follows.reload()
          detail.reload()
        }}
      />
      <ReasonSheet
        visible={voidOpen}
        title="作废线索"
        subtitle={clueTitle(c)}
        label="作废原因"
        requiredMessage="请填写作废原因"
        submitText="确认作废"
        onClose={() => setVoidOpen(false)}
        onSubmit={async (reason) => {
          await voidClue(c.id, { invalidReason: reason })
          Toast.show({ content: '已作废', icon: 'success' })
          detail.reload()
        }}
      />
    </SubPage>
  )
}
