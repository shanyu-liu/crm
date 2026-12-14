/**
 * VisitForm - 写拜访 / 编辑拜访记录（字段编排 customer/visit_record/visit_basic）
 * 可见范围：写拜访时可选；编辑时仅申请人（服务端 canChangeVisibility）可改，保存后单独调可见范围接口
 * 便捷：从客户详情进入自动带入客户；客户可搜索、最近拜访过的排前面；选中后上级 / 下级 / 客户等级自动带出
 * 拜访方式默认上次所用；拜访日期不预填（不早于今天往前 14 天）；关键人、所在部门手动填写
 * 附件支持拍照 / 相册 / 文件（最多 5 个）；待办在表单内逐条添加
 */
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, DotLoading, Selector, Toast } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import FormRow from '@/components/form/FormRow'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import DateField from '@/components/common/DateField'
import FilePicker from '@/components/common/FilePicker'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import { useRequest } from '@/hooks/useRequest'
import { readRecent, pushRecent } from '@/hooks/useRecent'
import { getCustomerTree, gradeTagMap } from '@/api/customer'
import { addVisit, updateVisit, updateVisitVisibility, getVisitDetail, getVisitApplicant, isVisitReadOnly, VISIT_METHOD_OPTIONS, JOB_LEVEL_OPTIONS, VISIT_VISIBILITY_LABELS } from '@/api/visit'
import VisitCustomerPicker from './VisitCustomerPicker'
import TodoEditor from './TodoEditor'
import {
  VISIT_ACCEPT, VISIT_MAX_FILES, VISIT_DATE_LOOKBACK_DAYS, visitDateMin, isVisitDateTooEarly,
  toVisitAttachment, flattenTree, deriveFromCustomer, checkTodos
} from './visitRules'

const LOC = { menu: 'customer', subPage: 'visit_record', subModule: 'visit_basic' }
const EXTRA_OPTIONS = {
  visitMethod: VISIT_METHOD_OPTIONS.map((x) => ({ label: x, value: x })),
  jobLevel: JOB_LEVEL_OPTIONS.map((x) => ({ label: x, value: x }))
}
const VISIBILITY_OPTIONS = Object.entries(VISIT_VISIBILITY_LABELS).map(([value, label]) => ({ value, label: value === 'private' ? `${label}（超级管理员可查看）` : label }))

/** 初始值：编辑回填；新建时拜访方式默认上次所用、拜访日期留空 */
function initialOf(record, preset) {
  if (record) {
    return {
      visitDate: record.visitDate || '', visitMethod: record.visitMethod || '', customerId: record.customerId,
      customerGrade: record.customerGrade || '', parentCustomer: record.parentCustomer || '', subCustomers: record.subCustomers || '',
      keyContact: record.keyContact || '', contactDept: record.contactDept || '', jobLevel: record.jobLevel || '', communication: record.communication || ''
    }
  }
  return { visitDate: '', visitMethod: readRecent('visitMethod')[0] || '', ...(preset || {}) }
}

function FormBody({ record, tree, presetId }) {
  const navigate = useNavigate()
  const isEdit = !!record
  const flat = flattenTree(tree)
  const preset = presetId != null ? flat.find((c) => c.id === presetId) : null
  const [customerName, setCustomerName] = useState(record?.customerName || preset?.name || '')
  const [attachments, setAttachments] = useState(record?.attachments || [])
  const [todos, setTodos] = useState(record?.todoList ? record.todoList.map((t) => ({ ...t })) : [])
  // 可见范围：编辑态按原记录回填；仅申请人（canChangeVisibility）可修改；初值只在挂载时取一次，避免 record 刷新后基准漂移
  const [initialVisibility] = useState(record?.visibility || 'superiors')
  const [visibility, setVisibility] = useState(initialVisibility)
  // 服务端已保存的可见范围：单独接口成功后更新，编辑提交失败重试时据此跳过重复调用
  const savedVisRef = useRef(initialVisibility)
  const canSetVisibility = !isEdit || !!record.canChangeVisibility
  const [submitting, setSubmitting] = useState(false)
  const me = useRequest(() => getVisitApplicant().then(({ data }) => data || {}).catch(() => ({})), isEdit ? null : 'visit-applicant')
  const presetModel = preset ? { customerId: preset.id, ...deriveFromCustomer(preset) } : null
  const form = useDynamicForm(LOC, { extraOptions: EXTRA_OPTIONS, initModel: () => initialOf(record, presetModel) })
  // 附件 / 待办 / 可见范围任何改动都算已填写（与初始值比较，编辑态不改动不弹确认）
  const [touched, setTouched] = useState(false)
  const touch = (setter) => (v) => {
    setTouched(true)
    setter(v)
  }
  const confirmLeave = useLeaveConfirm(form.dirty || touched)
  const applicant = isEdit ? record.applicant : me.data?.applicant
  const applicantDept = isEdit ? record.applicantDept : me.data?.applicantDept

  const renderField = (f, { value, set }) => {
    switch (f.dataKey || f.dictCode) {
      case 'visitDate':
        return <DateField value={value} onChange={set} min={visitDateMin()} placeholder="请选择拜访日期" title="拜访日期" />
      case 'applicant':
        return <ReadonlyValue value={applicant} placeholder="当前登录人" />
      case 'applicantDeptId':
        return <ReadonlyValue value={applicantDept} placeholder="申请人未归属部门" />
      case 'customerId':
        return (
          <VisitCustomerPicker
            tree={tree}
            value={value ?? null}
            valueName={customerName}
            onChange={(node) => {
              set(node.id)
              const d = deriveFromCustomer(node)
              setCustomerName(d.customerName)
              form.patchModel({ parentCustomer: d.parentCustomer, customerGrade: d.customerGrade, subCustomers: d.subCustomers })
            }}
          />
        )
      case 'customerGrade': {
        const g = gradeTagMap[form.model.customerGrade]
        return g ? <ReadonlyValue value={`${g.label} 级`} /> : <ReadonlyValue value="" placeholder="选客户后自动带出" />
      }
      case 'parentCustomer':
        return <ReadonlyValue value={form.model.customerId ? form.model.parentCustomer || '无' : ''} placeholder="选客户后自动带出" />
      case 'subCustomers':
        return <ReadonlyValue value={form.model.customerId ? form.model.subCustomers || '无' : ''} placeholder="选客户后自动带出" />
      default:
        return undefined
    }
  }

  const submit = async () => {
    if (!isEdit && !applicant) return Toast.show({ content: '未获取到当前登录人，请刷新页面后重试' })
    if (!isEdit && !applicantDept) return Toast.show({ content: '当前账号未归属部门，请联系管理员在组织架构中设置' })
    const m = form.model
    const dateErr = m.visitDate && (!isEdit || m.visitDate !== record.visitDate) && isVisitDateTooEarly(m.visitDate)
      ? `拜访日期不能早于今天往前 ${VISIT_DATE_LOOKBACK_DAYS} 天` : ''
    // 申请人 / 申请部门由服务端按登录人定格，不参与编排校验与提交
    if (!form.validate({ visitDate: dateErr }, ['applicant', 'applicantDeptId'])) return
    const todoErr = checkTodos(todos)
    if (todoErr) return Toast.show({ content: todoErr })
    const values = form.getValues()
    delete values.applicant
    delete values.applicantDeptId
    const payload = { ...values, customerName, attachments, todoList: todos }
    setSubmitting(true)
    // 本次提交是否已单独保存了可见范围，用于编辑提交失败时提示「只成功了一半」
    let visSaved = false
    try {
      if (isEdit) {
        // 更新接口不处理可见范围，有变化时先单独调可见范围接口：它失败时整单未落库，重试不会重复建待办；
        // 与已保存值比较，编辑提交失败后重试不再重复调用
        if (canSetVisibility && visibility !== savedVisRef.current) {
          await updateVisitVisibility(record.id, visibility)
          savedVisRef.current = visibility
          visSaved = true
        }
        await updateVisit({ ...payload, id: record.id })
        Toast.show({ content: '更新成功', icon: 'success' })
      } else {
        await addVisit({ ...payload, visibility })
        Toast.show({ content: '新增成功', icon: 'success' })
        if (values.visitMethod) pushRecent('visitMethod', values.visitMethod)
        if (values.customerId != null) pushRecent('visitCustomer', { id: values.customerId }, (x) => x.id)
      }
      navigate(-1)
    } catch (e) {
      // 请求层已提示；可见范围已生效但编辑未保存时补充说明，避免误以为整单失败。
      // Toast 为单例会顶掉请求层提示，因此把失败原因拼进补充说明
      if (visSaved) Toast.show({ content: `可见范围已更新，其他修改未保存：${e?.message || '请重试'}` })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SubPage
      title={isEdit ? '编辑' : '写拜访'}
      onBack={confirmLeave}
      footer={<Button block size="large" color="primary" loading={submitting} onClick={submit}>{isEdit ? '保存' : '提交'}</Button>}
    >
      <FormGroup title="拜访信息">
        <DynamicForm form={form} renderField={renderField} />
      </FormGroup>
      <FormGroup title="可见范围">
        <FormRow label="可见范围" vertical>
          {canSetVisibility
            ? <Selector columns={1} options={VISIBILITY_OPTIONS} value={[visibility]} showCheckMark={false} onChange={(v) => v.length && touch(setVisibility)(v[0])} />
            : <ReadonlyValue value={VISIBILITY_OPTIONS.find((o) => o.value === visibility)?.label || ''} />}
        </FormRow>
      </FormGroup>
      <FormGroup title="附件">
        <FormRow label="附件" vertical hint={`最多 ${VISIT_MAX_FILES} 个`}>
          <FilePicker value={attachments} onChange={touch(setAttachments)} accept={VISIT_ACCEPT} max={VISIT_MAX_FILES} toItem={toVisitAttachment} />
        </FormRow>
      </FormGroup>
      <FormGroup title="TO DO 清单">
        <div style={{ padding: '8px 16px 16px' }}>
          <TodoEditor value={todos} onChange={touch(setTodos)} />
        </div>
      </FormGroup>
      <div style={{ height: 16 }} />
    </SubPage>
  )
}

export default function VisitForm() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const isEdit = id != null
  const visitId = isEdit ? Number(id) : null
  const presetRaw = search.get('customerId')
  const presetId = presetRaw != null && Number.isFinite(Number(presetRaw)) ? Number(presetRaw) : null
  const detail = useRequest(() => getVisitDetail(visitId).then(({ data }) => data), isEdit && Number.isFinite(visitId) ? `visit/${visitId}` : null)
  const tree = useRequest(() => getCustomerTree().then(({ data }) => data || []).catch(() => []), 'customer-tree')

  // 编辑态等详情、带客户进入时等客户树（预置需在树里找到该客户，找不到则不预置）
  const waiting = (isEdit && (detail.loading || !detail.data)) || (presetId != null && tree.loading && !tree.data)
  if (waiting) {
    // 编辑态详情已加载完但没有数据，直接提示，不必等客户树
    const notFound = isEdit && !detail.loading && !detail.data
    return <SubPage title={isEdit ? '编辑' : '写拜访'}><div style={{ padding: 48, textAlign: 'center' }}>{notFound ? '拜访记录不存在或无权编辑' : <DotLoading />}</div></SubPage>
  }
  if (isEdit && isVisitReadOnly(detail.data)) {
    return <SubPage title="编辑"><div style={{ padding: 48, textAlign: 'center' }}>无权修改该私密拜访记录</div></SubPage>
  }
  // 非私密但服务端判定不可编辑（如上级查看下属拜访）：与详情页隐藏「编辑」同口径，不展示表单
  if (isEdit && !detail.data.canEdit) {
    return <SubPage title="编辑"><div style={{ padding: 48, textAlign: 'center' }}>拜访记录不存在或无权编辑</div></SubPage>
  }
  return <FormBody key={isEdit ? visitId : `new-${presetId ?? ''}`} record={isEdit ? detail.data : null} tree={tree.data} presetId={presetId} />
}
