/**
 * useOpportunityForm - 商机录入表单（字段编排 opportunity/opportunity_detail/basic_info）
 * 新增商机、编辑商机、线索转商机共用：所属客户带出客户等级；项目类型联动支撑型 / 紧密型字段
 * 返回 { body, validate, buildPayload, dirty }，由页面组织提交流程
 */
import { useState } from 'react'
import StatusTag from '@/components/common/StatusTag'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import CustomerPicker from '@/components/biz/CustomerPicker'
import FilePicker from '@/components/common/FilePicker'
import { gradeTagMap } from '@/api/clue'
import {
  SOURCE_OPTIONS, LEAD_LEVEL_OPTIONS, BUSINESS_TYPE_OPTIONS, OPPO_INDUSTRY_LINE_OPTIONS,
  createSupportFields, createCompactFields
} from '@/api/opportunity'
import { tagColorOf } from '@/utils/tag'
import { SupportFieldsForm, CompactFieldsForm } from './ProjectFields'
import { validateProjectFields } from './opportunityRules'

const LOC = { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' }
// 招投标项目、行业线按字段编排显示；负责人部门在系统信息展示，不在表单中填写
const HIDDEN = ['ownerDeptName']
const EXTRA_OPTIONS = {
  source: SOURCE_OPTIONS,
  leadLevel: LEAD_LEVEL_OPTIONS,
  businessTypes: BUSINESS_TYPE_OPTIONS,
  industryLine: OPPO_INDUSTRY_LINE_OPTIONS.map((x) => ({ label: x, value: x }))
}

/** 已选项目类型（数字数组） */
const typesOf = (v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : [])

/**
 * @param {object} opts
 * @param {object} [opts.initial] 初始值（编辑回填 / 线索转化预填），含 customerName、supportFields、compactFields
 * @param {boolean} [opts.sourceLocked] 来源固定为「线索转化」只读
 */
export function useOpportunityForm({ initial = {}, sourceLocked } = {}) {
  const [customerName, setCustomerName] = useState(initial.customerName || '')
  const [support, setSupport] = useState(() => ({ ...createSupportFields(), ...(initial.supportFields || {}) }))
  const [compact, setCompact] = useState(() => ({ ...createCompactFields(), ...(initial.compactFields || {}) }))
  const [projErrors, setProjErrors] = useState({ support: {}, compact: {} })
  // 项目类型字段组由页面自管，改动同样算已填写
  const [projTouched, setProjTouched] = useState(false)
  const editSupport = (v) => { setProjTouched(true); setSupport(v) }
  const editCompact = (v) => { setProjTouched(true); setCompact(v) }
  // 编排字段初始值：去掉页面自管的客户名称与专属字段组
  const initModel = () => {
    const m = { ...initial }
    delete m.customerName
    delete m.supportFields
    delete m.compactFields
    return m
  }
  const form = useDynamicForm(LOC, { extraOptions: EXTRA_OPTIONS, hiddenCodes: HIDDEN, initModel })
  const types = typesOf(form.model.businessTypes)

  // 取消某项目类型时重置对应字段组（与后台一致）
  const onFieldChange = (key, v) => {
    if (key !== 'businessTypes') return
    const next = typesOf(v)
    if (!next.includes(1)) setSupport(createSupportFields())
    if (!next.includes(2)) setCompact(createCompactFields())
  }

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
      return g ? <StatusTag color={tagColorOf(g.tagType)}>{g.label} 级</StatusTag> : <ReadonlyValue value="" placeholder="选客户后自动带出" />
    }
    if (key === 'attachments') return <FilePicker value={value || []} onChange={set} />
    if (key === 'source' && sourceLocked) return <ReadonlyValue value="线索转化" />
    return undefined
  }

  /**
   * 校验：编排字段 + 项目类型 + 已勾选类型的专属字段
   * @param {{requireTypes?: boolean}} [o] 是否必须选择项目类型（新增 / 转化为 true，编辑为 false）
   */
  const validate = ({ requireTypes = true } = {}) => {
    const pe = validateProjectFields(types, support, compact)
    setProjErrors(pe)
    const extra = {
      customerId: form.model.customerId == null ? '请选择所属客户' : '',
      businessTypes: requireTypes && !types.length ? '请选择项目类型' : '',
      ...pe.support,
      ...pe.compact
    }
    return form.validate(extra)
  }

  /** 提交负载：业务区域数组用「/」连接，带客户名称与专属字段组 */
  const buildPayload = () => {
    const m = form.getValues()
    delete m.ownerDeptName
    return {
      ...m,
      customerName,
      businessTypes: types,
      businessRegion: Array.isArray(m.businessRegion) ? m.businessRegion.join('/') : m.businessRegion,
      supportFields: support,
      compactFields: compact
    }
  }

  const body = (
    <>
      <FormGroup title="商机信息">
        <DynamicForm form={form} renderField={renderField} onFieldChange={onFieldChange} />
      </FormGroup>
      {types.includes(1) && <SupportFieldsForm value={support} onChange={editSupport} errors={projErrors.support} />}
      {types.includes(2) && <CompactFieldsForm value={compact} onChange={editCompact} errors={projErrors.compact} />}
    </>
  )

  return { body, validate, buildPayload, dirty: form.dirty || projTouched, form, customerName }
}
