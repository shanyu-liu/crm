/**
 * CustomerForm - 新增 / 编辑客户（字段编排 customer/customer_detail/basic_info，非国企时追加 non_soe_info）
 * 新增：提交新增审批；编辑：生成待生效变更，审批通过后生效，在途期间不可再改
 * 联动：客户经理带出所属部门；所在地匹配区域市场人员，自动并入协同归属为「本应归属人」
 * 新增时顶部「拍照识别」：识别营业执照 / 企查查截图，只填入空白字段（与后台同口径）
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, DotLoading, NoticeBar, TextArea, Toast } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import FormRow from '@/components/form/FormRow'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import PersonPicker from '@/components/common/PersonPicker'
import TreePicker from '@/components/common/TreePicker'
import FilePicker from '@/components/common/FilePicker'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import { useRequest } from '@/hooks/useRequest'
import { fetchAllPages } from '@/api/common'
import {
  getCustomerRelations, addCustomer, updateCustomer, getCustomerTree, getRegionMarketManagers,
  isNonSoeCategory, isApprovalLocked, pruneHiddenNonSoeFields,
  resolveRegionMarketManagers, mergeMappedAssignees
} from '@/api/customer'
import { AssigneesField, MultiPersonField } from './CustomerFormFields'
import { excludeSubtree, toBasicModel, toNonSoeModel, toDemand } from './customerFormModel'
import CustomerOcrPrefill from './CustomerOcrPrefill'

const BASIC = { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' }
const NON_SOE = { menu: 'customer', subPage: 'customer_detail', subModule: 'non_soe_info' }
const DEMAND_FIELDS = [
  { key: 'hrServiceDemand', label: '人力资源服务业务需求' },
  { key: 'budgetInfo', label: '资金预算情况' },
  { key: 'competitionInfo', label: '竞争情况' },
  { key: 'cooperationInfo', label: '合作情况' }
]
// 协同归属、交付负责人是多选标签，横排时标签会挤出行外，改用上下结构
const VERTICAL_CODES = ['assignees', 'deliveryOwnerIds']

function FormBody({ customer }) {
  const navigate = useNavigate()
  const isEdit = !!customer
  const [submitting, setSubmitting] = useState(false)
  const [extra, setExtra] = useState({ ownerName: customer?.ownerName || '', departmentName: customer?.departmentName || '' })
  const [demand, setDemand] = useState(() => toDemand(customer))
  const basic = useDynamicForm(BASIC, { hiddenCodes: ['approvalStatus'], initModel: () => toBasicModel(customer) })
  const nonSoe = useDynamicForm(NON_SOE, { initModel: () => toNonSoeModel(customer) })
  // 客户需求信息由页面自管，改动同样算已填写
  const [demandTouched, setDemandTouched] = useState(false)
  const confirmLeave = useLeaveConfirm(basic.dirty || nonSoe.dirty || demandTouched)
  const showNonSoe = isNonSoeCategory(basic.model.category)

  // 区域市场映射与上级客户候选
  const mapping = useRequest(() => fetchAllPages((p) => getRegionMarketManagers(p)), 'region-market')
  const tree = useRequest(() => getCustomerTree().then(({ data }) => data || []).catch(() => []), 'customer-tree')
  const parentOptions = excludeSubtree(tree.data, customer?.id)
  const mapped = resolveRegionMarketManagers(mapping.data || [], basic.model.region || [])
  const ownerId = basic.model.ownerId ?? null
  const mismatch = mapped.length && ownerId && !mapped.some((m) => m.managerId === ownerId)
    ? `该客户所在地对应的市场人员为${mapped.map((m) => m.managerName).filter(Boolean).join('、')}，当前客户经理与区域配置不一致；仍可保存。`
    : ''

  // 所在地 / 客户经理变化时刷新本应归属人
  const syncAssignees = (region, owner) => {
    const m = resolveRegionMarketManagers(mapping.data || [], region || [])
    basic.patchModel({ assignees: mergeMappedAssignees(basic.model.assignees || [], m.map((x) => x.managerId), owner) })
  }

  // 非国企补充：隐藏的互斥字段同步清空
  const onNonSoeChange = (key, v) => {
    if (key === 'taxClearanceStatus') {
      if (v !== '有') nonSoe.patchModel({ taxClearanceFiles: [] })
      if (v !== '无') nonSoe.patchModel({ taxClearanceReason: '' })
    }
    if (key === 'soeProjectExperience' && v !== '是') nonSoe.patchModel({ soeProjectExample: '', clientPartyAName: '' })
  }

  const renderBasic = (f, { value, set }) => {
    switch (f.dataKey || f.dictCode) {
      case 'ownerId':
        return (
          <PersonPicker
            value={value ?? null}
            valueName={extra.ownerName}
            includeDisabled={false}
            onChange={(id, p) => {
              set(id)
              setExtra({ ownerName: p?.name || '', departmentName: p?.dept || '' })
              // 一次算出最终协同归属：先移除新客户经理，再按所在地并入本应归属人（只 patch 一次，避免互相覆盖）
              const base = (basic.model.assignees || []).filter((a) => !(a.type === 'user' && a.id === id))
              const m = resolveRegionMarketManagers(mapping.data || [], basic.model.region || [])
              basic.patchModel({ departmentId: p?.deptId ?? null, assignees: mergeMappedAssignees(base, m.map((x) => x.managerId), id) })
            }}
          />
        )
      case 'departmentId':
        return <ReadonlyValue value={extra.departmentName} placeholder="选择客户经理后带出" />
      case 'assignees':
        return <AssigneesField value={value || []} ownerId={ownerId} onChange={set} />
      case 'deliveryOwnerIds':
        return <MultiPersonField value={value || []} onChange={set} placeholder="添加交付负责人" />
      case 'parentId':
        return <TreePicker data={parentOptions} mode="leaf" valueKey="id" labelKey="name" value={value ?? null} onChange={(v) => set(v ?? null)} placeholder="选择上级客户（选填）" title="选择上级客户" />
      default:
        return undefined
    }
  }

  const submit = async () => {
    if (mapping.error) return Toast.show({ content: '区域人员映射加载失败，请刷新后重试，避免遗漏本应归属人' })
    if (mapping.loading || !mapping.data) return Toast.show({ content: '区域人员映射加载中，请稍候' })
    const ok = basic.validate()
    if (!ok || (showNonSoe && !nonSoe.validate())) return
    const { region = [], assignees = [], ...rest } = basic.getValues()
    delete rest.approvalStatus
    const finalAssignees = mergeMappedAssignees(assignees.filter((a) => a.id > 0), mapped.map((m) => m.managerId), Number(rest.ownerId) || null)
    const nonSoeValues = showNonSoe ? { ...nonSoe.getValues(), ...pruneHiddenNonSoeFields(nonSoe.getValues()) } : {}
    const payload = { ...rest, assignees: finalAssignees, ...extra, ...demand, ...nonSoeValues, province: region[0] || '', city: region[1] || '' }
    setSubmitting(true)
    try {
      if (isEdit) {
        const { data } = await updateCustomer({ ...payload, id: customer.id })
        // 没有改动时留在当前页，便于继续修改；同时清掉已填写标记，避免返回时误弹放弃确认
        if (!data?.pending) {
          basic.setDirty(false)
          nonSoe.setDirty(false)
          setDemandTouched(false)
          return Toast.show({ content: '未修改任何内容' })
        }
        Toast.show({ content: '已提交审批', icon: 'success' })
      } else {
        await addCustomer(payload)
        Toast.show({ content: '已提交审批', icon: 'success' })
      }
      navigate(-1)
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SubPage
      title={isEdit ? '编辑客户' : '新增客户'}
      onBack={confirmLeave}
      footer={<Button block size="large" color="primary" loading={submitting} onClick={submit}>提交审批</Button>}
    >
      <NoticeBar content={isEdit ? '修改将提交变更审批，审批通过后生效' : '新增客户需审批通过后才能被其他模块引用'} color="info" wrap />
      {mismatch && <NoticeBar content={mismatch} color="alert" wrap />}
      {!isEdit && <CustomerOcrPrefill basic={basic} nonSoe={nonSoe} showNonSoe={showNonSoe} />}
      <FormGroup title="基本信息">
        <DynamicForm
          form={basic}
          renderField={renderBasic}
          onFieldChange={(key, v) => key === 'region' && syncAssignees(v, ownerId)}
          verticalCodes={VERTICAL_CODES}
        />
      </FormGroup>
      {showNonSoe && (
        <FormGroup title="非国企补充信息">
          <DynamicForm form={nonSoe} onFieldChange={onNonSoeChange} />
        </FormGroup>
      )}
      <FormGroup title="客户需求信息">
        {DEMAND_FIELDS.map((d) => (
          <FormRow key={d.key} label={d.label} vertical>
            <TextArea value={demand[d.key] || ''} onChange={(v) => { setDemandTouched(true); setDemand((s) => ({ ...s, [d.key]: v })) }} maxLength={2000} placeholder="选填" autoSize={{ minRows: 2, maxRows: 8 }} />
          </FormRow>
        ))}
        <FormRow label="附件" vertical>
          <FilePicker value={demand.attachments} onChange={(v) => { setDemandTouched(true); setDemand((s) => ({ ...s, attachments: v })) }} />
        </FormRow>
      </FormGroup>
      <div style={{ height: 16 }} />
    </SubPage>
  )
}

export default function CustomerForm() {
  const { id } = useParams()
  const isEdit = id != null
  const customerId = isEdit ? Number(id) : null
  const valid = isEdit && Number.isFinite(customerId)
  const { data, loading } = useRequest(() => getCustomerRelations(customerId).then(({ data: d }) => d?.customer), valid ? `customer/${customerId}` : null)
  if (isEdit && (loading || !data)) {
    return <SubPage title="编辑客户"><div style={{ padding: 48, textAlign: 'center' }}>{loading ? <DotLoading /> : '客户不存在或无权编辑'}</div></SubPage>
  }
  if (isEdit && isApprovalLocked(data)) {
    return <SubPage title="编辑客户"><div style={{ padding: 48, textAlign: 'center' }}>该客户有审批中的申请，审批完成前不能修改</div></SubPage>
  }
  return <FormBody key={isEdit ? customerId : 'new'} customer={isEdit ? data : null} />
}
