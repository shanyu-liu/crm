/**
 * ClueForm - 新增 / 编辑线索（字段编排 clue/clue_list/clue_basic）
 * 所属客户可搜索、最近选过的排前面；选中后客户等级自动带出
 * 提交：新增 POST /admin/crm/clue/add，编辑 PUT /admin/crm/clue/update/:id；成功后返回
 */
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, DotLoading, Toast } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import CustomerPicker from '@/components/biz/CustomerPicker'
import FilePicker from '@/components/common/FilePicker'
import SystemInfo from '@/components/biz/SystemInfo'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import { useRequest } from '@/hooks/useRequest'
import { useUser } from '@/store/userContext'
import { addClue, updateClue, getClueDetail, gradeTagMap } from '@/api/clue'
import { canEdit } from './clueRules'

const LOC = { menu: 'clue', subPage: 'clue_list', subModule: 'clue_basic' }

/** 编辑态回填：只取表单字段 */
const toModel = (d) => ({
  customerId: d.customerId ?? null,
  customerGrade: d.customerGrade || '',
  contactName: d.contactName || '',
  contactPhone: d.contactPhone || '',
  contactAddress: d.contactAddress || '',
  regionPath: Array.isArray(d.regionPath) ? [...d.regionPath] : [],
  detail: d.detail || '',
  attachments: d.attachments || []
})

/** 表单主体：编辑态等详情加载完成后再挂载，保证初始值一次到位 */
function ClueFormBody({ clue }) {
  const navigate = useNavigate()
  const { profile } = useUser()
  const isEdit = !!clue
  const [customerName, setCustomerName] = useState(clue?.customerUnitName || '')
  const [submitting, setSubmitting] = useState(false)
  const form = useDynamicForm(LOC, { initModel: () => (clue ? toModel(clue) : {}) })
  const confirmLeave = useLeaveConfirm(form.dirty)

  // 系统信息：新增为当前登录人；编辑为原记录（无负责人时显示待分配 / 公海池）
  const sysItems = useMemo(() => {
    if (!isEdit) return [
      { label: '负责人', value: profile?.name },
      { label: '负责人所属部门', value: profile?.dept },
      { label: '创建人', value: profile?.name },
      { label: '创建时间', value: '保存后自动生成' }
    ]
    return [
      { label: '负责人', value: clue.ownerName || (clue.assignStatus === 1 ? '待分配' : '公海池') },
      { label: '负责人所属部门', value: clue.ownerDeptName },
      { label: '负责人工号', value: clue.ownerCode },
      { label: '创建人', value: clue.creatorName },
      { label: '创建人工号', value: clue.creatorCode },
      { label: '创建时间', value: clue.createTime }
    ]
  }, [isEdit, clue, profile])

  // 页面定制控件：所属客户（带出等级）、客户等级只读、附件
  const renderField = (f, { value, set }) => {
    const key = f.dataKey || f.dictCode
    if (key === 'customerId') {
      return (
        <CustomerPicker
          value={value ?? null}
          valueName={customerName}
          onChange={(id, c) => {
            set(id)
            setCustomerName(c?.name || '')
            form.patchModel({ customerGrade: c?.customerGrade || '' })
          }}
        />
      )
    }
    if (key === 'customerGrade') {
      const g = gradeTagMap[form.model.customerGrade]
      return g ? <ReadonlyValue value={`${g.label} 级`} /> : <ReadonlyValue value="" placeholder="选客户后自动带出" />
    }
    if (key === 'attachments') return <FilePicker value={value || []} onChange={set} />
    return undefined
  }

  const submit = async () => {
    if (!form.validate({ customerId: form.model.customerId == null ? '请选择所属客户' : '' })) return
    const m = form.getValues()
    const payload = {
      customerId: m.customerId ?? null,
      customerUnitName: customerName,
      contactName: m.contactName || '',
      contactPhone: m.contactPhone || '',
      contactAddress: m.contactAddress || '',
      regionPath: m.regionPath || [],
      detail: m.detail || '',
      attachments: m.attachments || []
    }
    setSubmitting(true)
    try {
      if (isEdit) await updateClue(clue.id, payload)
      else await addClue(payload)
      Toast.show({ content: isEdit ? '保存成功' : '新增成功', icon: 'success' })
      navigate(-1)
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SubPage
      title={isEdit ? '编辑线索' : '新增线索'}
      onBack={confirmLeave}
      footer={<Button block size="large" color="primary" loading={submitting} onClick={submit}>{isEdit ? '保存' : '提交'}</Button>}
    >
      <FormGroup title="线索信息">
        <DynamicForm form={form} renderField={renderField} />
      </FormGroup>
      <SystemInfo items={sysItems} />
      <div style={{ height: 16 }} />
    </SubPage>
  )
}

export default function ClueForm() {
  const { id } = useParams()
  const { profile } = useUser()
  // 路由带 id 即编辑态；id 非法时按「不存在」处理，不退化成新增
  const isEdit = id != null
  const clueId = isEdit ? Number(id) : null
  const valid = isEdit && Number.isFinite(clueId)
  const { data, loading } = useRequest(() => getClueDetail(clueId).then(({ data: d }) => d), valid ? `clue/${clueId}` : null)
  if (isEdit && (loading || !data)) {
    return <SubPage title="编辑线索"><div style={{ padding: 48, textAlign: 'center' }}>{loading ? <DotLoading /> : '线索不存在或无权编辑'}</div></SubPage>
  }
  // 直接访问编辑地址时同样拦截不可编辑的线索（已转化 / 作废 / 审批中 / 公海只读）
  if (isEdit && !canEdit(data, profile)) {
    return <SubPage title="编辑线索"><div style={{ padding: 48, textAlign: 'center' }}>当前线索不可编辑</div></SubPage>
  }
  return <ClueFormBody key={isEdit ? clueId : 'new'} clue={isEdit ? data : null} />
}
