/**
 * ClueConvert - 线索转商机：补充商机资料后提交审批，审批通过才生成商机
 * 预填：所属客户、联系人、业务区域、商机名称「{客户}（线索转化）」、来源固定「线索转化」、附件
 * 提交前查重：有同客户同联系人的在跟商机时提示，确认后继续
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Dialog, DotLoading, NoticeBar, Toast } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import SystemInfo from '@/components/biz/SystemInfo'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import { useRequest } from '@/hooks/useRequest'
import { getClueDetail, convertClueToOpportunity, checkOpportunityDuplicate } from '@/api/clue'
import { useOpportunityForm } from '@/pages/opportunity/useOpportunityForm'
import { duplicateMessage } from '@/pages/opportunity/opportunityRules'
import { clueTitle } from './clueRules'

/** 由线索生成商机表单预填值 */
const prefillOf = (c) => ({
  customerId: c.customerId ?? null,
  customerName: c.customerUnitName || c.customerName || '',
  customerGrade: c.customerGrade || '',
  contactName: c.contactName || '',
  contactPhone: c.contactPhone || '',
  contactAddress: c.contactAddress || '',
  businessRegion: Array.isArray(c.regionPath) ? [...c.regionPath] : [],
  name: c.customerUnitName ? `${c.customerUnitName}（线索转化）` : '',
  source: 5,
  detail: '',
  attachments: Array.isArray(c.attachments) ? [...c.attachments] : [],
  businessTypes: []
})

function ConvertBody({ clue }) {
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const opp = useOpportunityForm({ initial: prefillOf(clue), sourceLocked: true })
  const confirmLeave = useLeaveConfirm(opp.dirty)

  const submit = async () => {
    if (!opp.validate()) return
    const payload = opp.buildPayload()
    setSubmitting(true)
    try {
      // 查重：命中时由用户确认是否继续
      const { data: matches } = await checkOpportunityDuplicate({ customerId: payload.customerId, contactName: payload.contactName })
      if (Array.isArray(matches) && matches.length) {
        const ok = await Dialog.confirm({
          title: '商机重复提示',
          content: <div style={{ whiteSpace: 'pre-line' }}>{duplicateMessage(matches, '当前已有上述人员在跟进，是否继续转商机？继续后需线索转商机审批通过才会生成商机。')}</div>,
          confirmText: '继续转商机'
        })
        if (!ok) return
      }
      // 与后台一致：转商机只传 customerUnitName
      const { customerName: unitName, ...rest } = payload
      await convertClueToOpportunity(clue.id, { ...rest, customerUnitName: unitName })
      Toast.show({ content: '已提交转商机审批', icon: 'success' })
      navigate(-1)
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SubPage
      title="转商机"
      onBack={confirmLeave}
      footer={<Button block size="large" color="primary" loading={submitting} onClick={submit}>提交审批</Button>}
    >
      <NoticeBar content={`来源线索：${clueTitle(clue)}。提交后进入线索转商机审批流程，审批期间该线索不再生成跟进待办，已有的跟进待办同步关闭。`} color="info" wrap />
      {opp.body}
      <SystemInfo items={[
        { label: '负责人', value: clue.ownerName || '公海池' },
        { label: '负责人所属部门', value: clue.ownerDeptName },
        { label: '负责人工号', value: clue.ownerCode },
        { label: '创建人', value: clue.creatorName },
        { label: '创建人工号', value: clue.creatorCode }
      ]} />
      <div style={{ height: 16 }} />
    </SubPage>
  )
}

export default function ClueConvert() {
  const { id } = useParams()
  const clueId = Number(id)
  const { data, loading } = useRequest(() => getClueDetail(clueId).then(({ data: d }) => d), Number.isFinite(clueId) ? `clue/${clueId}` : null)
  if (loading || !data) {
    return <SubPage title="转商机"><div style={{ padding: 48, textAlign: 'center' }}>{loading ? <DotLoading /> : '读取线索详情失败'}</div></SubPage>
  }
  return <ConvertBody key={clueId} clue={data} />
}
