/**
 * DynamicForm - 按字段编排渲染表单（数据层由 useDynamicForm 提供）
 * renderField 返回非 undefined 时替换默认控件（对应 admin 的 #field:xxx 插槽）
 * 出错字段自动滚动到可见区域
 */
import { useEffect, useRef } from 'react'
import { DotLoading } from 'antd-mobile'
import FormRow from '@/components/form/FormRow'
import FieldControl from './FieldControl'
import { fieldKey } from './fieldSource'
import styles from '@/components/form/form.module.css'

// 长内容用上下结构：多行文本、附件、图片
const VERTICAL_TYPES = ['textarea', 'file', 'image']

/**
 * @param {object} props
 * @param {ReturnType<import('./useDynamicForm').useDynamicForm>} props.form
 * @param {(field:object, ctx:{value:any, set:(v:any)=>void, model:object}) => React.ReactNode} [props.renderField]
 * @param {(field:object) => React.ReactNode} [props.hintOf] 字段辅助说明
 * @param {string[]} [props.disabledCodes] 只读字段
 * @param {(key:string, value:any) => void} [props.onFieldChange] 字段变化回调（页面联动）
 * @param {string[]} [props.verticalCodes] 额外用上下结构的字段（如页面定制的多选标签）
 */
export default function DynamicForm({ form, renderField, hintOf, disabledCodes = [], onFieldChange, verticalCodes = [] }) {
  const rowRefs = useRef({})
  const { fields, model, errors, context, loading, setField } = form

  // 出现错误时滚动到第一个出错的字段
  useEffect(() => {
    const first = fields.map(fieldKey).find((k) => errors[k])
    if (first) rowRefs.current[first]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [errors, fields])

  if (loading) return <div className={styles.loading}><DotLoading /> 加载中</div>

  return fields.map((f) => {
    const key = fieldKey(f)
    const set = (v) => {
      setField(key, v)
      onFieldChange?.(key, v)
    }
    const custom = renderField?.(f, { value: model[key], set, model })
    return (
      <FormRow
        key={f.id}
        ref={(el) => { rowRefs.current[key] = el }}
        label={f.dictName}
        vertical={VERTICAL_TYPES.includes(f.fieldType) || verticalCodes.includes(key)}
        required={f.required === 1}
        error={errors[key]}
        hint={hintOf?.(f)}
      >
        {custom !== undefined ? custom : (
          <FieldControl field={f} value={model[key]} onChange={set} context={context} disabled={disabledCodes.includes(key)} />
        )}
      </FormRow>
    )
  })
}
