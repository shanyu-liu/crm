/**
 * OpportunityForm - 新增 / 编辑商机
 * 新增：先查重，命中同客户同联系人的在跟商机时确认后提交重复商机创建审批，否则直接新增
 * 编辑：PUT /admin/crm/opportunity/update，不查重；线索转化来源只读
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Dialog, DotLoading, Toast } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import SystemInfo from '@/components/biz/SystemInfo'
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import FormRow from '@/components/form/FormRow'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import { useRequest } from '@/hooks/useRequest'
import { useUser } from '@/store/userContext'
import { parseOpportunityRegion } from '@admin/views/opportunity/list/components/regionValue'
import {
  getOpportunityDetail, addOpportunity, updateOpportunity, checkOpportunityDuplicate, submitOpportunityDuplicateApproval
} from '@/api/opportunity'
import { hasOpportunitySourceClue, sourceClueDisplay, hasOpportunitySourceRef } from '@admin/views/opportunity/components/opportunityTrace'
import { useOpportunityForm } from './useOpportunityForm'
import { StageTag } from './OpportunityTags'
import { canEdit, duplicateMessage, ownerlessReadonly, ownerText, sourceRefLabel, sourceRefText } from './opportunityRules'

/** 编辑态回填 */
const toInitial = (d) => ({
  name: d.name,
  customerId: d.customerId,
  customerName: d.customerName || '',
  contactName: d.contactName || '',
  contactPhone: d.contactPhone || '',
  contactAddress: d.contactAddress || '',
  customerGrade: d.customerGrade || '',
  detail: d.detail || '',
  attachments: d.attachments || [],
  businessRegion: parseOpportunityRegion(d.businessRegion),
  budget: d.budget,
  businessTypes: Array.isArray(d.businessTypes) ? [...d.businessTypes] : [],
  industryLine: d.industryLine || '',
  relatedTenderUrl: d.relatedTenderUrl || '',
  source: d.source,
  leadLevel: d.leadLevel || '',
  supportFields: d.supportFields,
  compactFields: d.compactFields
})

/** 新增默认值：与 Web 端一致，商机来源默认「其他」(4)；招投标项目、行业线置空 */
const NEW_INITIAL = { businessTypes: [], businessRegion: [], industryLine: '', relatedTenderUrl: '', source: 4 }

/** 编辑态「跟进与来源」只读区（与 Web 端 OpportunityInfoEdit 一致：状态 / 下次跟进由专门流程维护） */
function TraceInfo({ opp }) {
  return (
    <FormGroup title="跟进与来源">
      <FormRow label="商机状态">
        <StageTag stage={opp.stage} />
      </FormRow>
      <FormRow label="下次跟进">
        <ReadonlyValue value={opp.nextFollowTime} />
      </FormRow>
      {hasOpportunitySourceClue(opp) && (
        <>
          <FormRow label="来源线索">
            <ReadonlyValue value={sourceClueDisplay(opp)} />
          </FormRow>
          <FormRow label="来源线索编号">
            <ReadonlyValue value={opp.sourceClueCode} />
          </FormRow>
        </>
      )}
      {hasOpportunitySourceRef(opp) && (
        <FormRow label={sourceRefLabel(opp)}>
          <ReadonlyValue value={sourceRefText(opp)} />
        </FormRow>
      )}
    </FormGroup>
  )
}

/** 系统信息：编辑取商机现值；新增为当前登录人，创建时间保存后生成 */
function sysItemsOf(opp, profile) {
  if (opp) {
    return [
      { label: '负责人', value: ownerText(opp) },
      { label: '负责人工号', value: opp.ownerCode },
      { label: '负责人所属部门', value: opp.ownerDeptName },
      { label: '创建人', value: opp.creatorName },
      { label: '创建人工号', value: opp.creatorCode },
      { label: '创建人部门', value: opp.creatorDeptName || opp.creatorDept },
      { label: '创建时间', value: opp.createTime }
    ]
  }
  // 人员工号即登录账号（与选人列表 code = username 同口径）
  return [
    { label: '负责人', value: profile?.name },
    { label: '负责人工号', value: profile?.username },
    { label: '负责人所属部门', value: profile?.dept },
    { label: '创建人', value: profile?.name },
    { label: '创建人工号', value: profile?.username },
    { label: '创建人部门', value: profile?.dept },
    { label: '创建时间', value: '保存后自动生成' }
  ]
}

function FormBody({ opp }) {
  const navigate = useNavigate()
  const { profile } = useUser()
  const isEdit = !!opp
  const [submitting, setSubmitting] = useState(false)
  const form = useOpportunityForm({ initial: isEdit ? toInitial(opp) : NEW_INITIAL, sourceLocked: isEdit && opp.source === 5 })
  const confirmLeave = useLeaveConfirm(form.dirty)

  // 新增：查重 → 命中则确认后走重复审批；否则直接新增
  const create = async (payload) => {
    const { data: matches } = await checkOpportunityDuplicate({ customerId: payload.customerId ?? null, contactName: String(payload.contactName || '') })
    if (Array.isArray(matches) && matches.length) {
      const ok = await Dialog.confirm({
        title: '商机重复提示',
        content: <div style={{ whiteSpace: 'pre-line' }}>{duplicateMessage(matches, '当前已有上述人员在跟进，是否继续创建？继续创建需领导审批通过后生效。')}</div>,
        confirmText: '继续创建'
      })
      if (!ok) return false
      await submitOpportunityDuplicateApproval(payload, matches)
      Toast.show({ content: '已提交重复商机创建审批', icon: 'success' })
      return true
    }
    await addOpportunity(payload)
    Toast.show({ content: '新增商机成功', icon: 'success' })
    return true
  }

  const submit = async () => {
    if (!form.validate({ requireTypes: !isEdit })) return
    const payload = form.buildPayload()
    setSubmitting(true)
    try {
      let done = true
      if (isEdit) {
        await updateOpportunity({ ...payload, id: opp.id })
        Toast.show({ content: '更新成功', icon: 'success' })
      } else {
        done = await create(payload)
      }
      if (done) navigate(-1)
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SubPage
      title={isEdit ? '编辑商机' : '新增商机'}
      onBack={confirmLeave}
      footer={<Button block size="large" color="primary" loading={submitting} onClick={submit}>{isEdit ? '保存' : '提交'}</Button>}
    >
      {form.body}
      {isEdit && <TraceInfo opp={opp} />}
      <SystemInfo items={sysItemsOf(opp, profile)} />
      <div style={{ height: 16 }} />
    </SubPage>
  )
}

export default function OpportunityForm() {
  const { id } = useParams()
  // 路由带 id 即编辑态；id 非法时按「不存在」处理，不退化成新增
  const isEdit = id != null
  const oppId = isEdit ? Number(id) : null
  const valid = isEdit && Number.isFinite(oppId)
  const { data, loading } = useRequest(() => getOpportunityDetail(oppId).then(({ data: d }) => d), valid ? `opp/${oppId}` : null)
  const { profile } = useUser()
  if (isEdit && (loading || !data)) {
    return <SubPage title="编辑商机"><div style={{ padding: 48, textAlign: 'center' }}>{loading ? <DotLoading /> : '商机不存在或无权编辑'}</div></SubPage>
  }
  // 直接访问编辑地址时同样拦截不可编辑的商机（转招投标 / 作废 / 审批中 / 只读权限 / 公海无负责人），与详情页只读口径一致
  if (isEdit && (!canEdit(data) || data.readOnlyAccess || ownerlessReadonly(data, profile))) {
    return <SubPage title="编辑商机"><div style={{ padding: 48, textAlign: 'center' }}>当前商机不可编辑</div></SubPage>
  }
  return <FormBody key={isEdit ? oppId : 'new'} opp={isEdit ? data : null} />
}
