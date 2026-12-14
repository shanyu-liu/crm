/**
 * FieldControl - 按字段类型渲染移动端录入控件（对应 admin DynamicFieldControl）
 * 选项 / 树数据来自 context.optionsMap / context.treeMap（按数据键登记）
 */
import { Input, TextArea, Stepper, Switch, Rate } from 'antd-mobile'
import OptionPicker from '@/components/common/OptionPicker'
import TreePicker from '@/components/common/TreePicker'
import DateField from '@/components/common/DateField'
import FilePicker from '@/components/common/FilePicker'
import PersonPicker from '@/components/common/PersonPicker'
import { FILE_FORMAT_MAP } from '@admin/api/dictionary'
import { fieldKey } from './fieldSource'

const INPUT_TYPES = { text: 'text', phone: 'tel', email: 'email' }

/** 文件格式编码转 accept（未配置时用通用附件格式） */
const acceptOf = (formats) => (formats || []).map((f) => FILE_FORMAT_MAP[f]?.accept).filter(Boolean).join(',') || undefined

/**
 * 补回当前值对应的已停用字典项（只回显，标「已停用」），与 admin withCurrentDisabled 同口径
 * @param {{label:string,value:any}[]} base 启用项
 * @param {{label:string,value:any}[]} [disabled] 停用项
 * @param {any} value 当前值
 */
function withDisabled(base, disabled, value) {
  if (!disabled?.length) return base
  const seen = new Set(base.map((o) => String(o.value)))
  const current = Array.isArray(value) ? value : [value]
  const extra = []
  for (const v of current) {
    if (v == null || v === '' || seen.has(String(v))) continue
    const hit = disabled.find((o) => String(o.value) === String(v))
    if (!hit) continue
    seen.add(String(v))
    extra.push({ label: `${hit.label}（已停用）`, value: v })
  }
  return extra.length ? [...base, ...extra] : base
}

/** 已选附件文件名（admin 的 file 字段存文件名数组） */
const fileNames = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean) : [])

/**
 * @param {object} props
 * @param {object} props.field 位置字段配置
 * @param {any} props.value
 * @param {(v:any) => void} props.onChange
 * @param {object} [props.context] { optionsMap, treeMap }
 * @param {boolean} [props.disabled]
 */
export default function FieldControl({ field, value, onChange, context = {}, disabled }) {
  const key = fieldKey(field)
  const ph = field.placeholder || (['select', 'multiSelect', 'radio', 'checkbox', 'date', 'datetime', 'cascader', 'address', 'member', 'department'].includes(field.fieldType) ? `请选择${field.dictName}` : `请输入${field.dictName}`)
  const max = field.validation?.maxLength ?? undefined
  const options = context.optionsMap?.[key] || []
  const tree = context.treeMap?.[key] || []

  switch (field.fieldType) {
    case 'textarea':
      return <TextArea value={value ?? ''} onChange={onChange} placeholder={ph} disabled={disabled} autoSize={{ minRows: key === 'detail' ? 4 : 2, maxRows: 10 }} maxLength={max} showCount={!!max} />
    case 'number':
    case 'amount':
      return (
        <Input
          type="text"
          inputMode="decimal"
          value={value == null ? '' : String(value)}
          onChange={(v) => {
            const s = v.replace(/[^\d.-]/g, '')
            if (s === '') return onChange(null)
            const n = Number(s)
            // 只有规范数字写法才转数字；'1.0'、'1.'、'-' 等输入中间态保留原串，交给校验判定
            onChange(Number.isFinite(n) && String(n) === s ? n : s)
          }}
          placeholder={ph}
          disabled={disabled}
          clearable
        />
      )
    case 'select':
    case 'radio':
      return <OptionPicker options={withDisabled(options, context.disabledMap?.[key], value)} value={value} onChange={onChange} disabled={disabled} placeholder={ph} title={field.dictName} />
    case 'multiSelect':
    case 'checkbox':
      return <OptionPicker multiple options={withDisabled(options, context.disabledMap?.[key], value)} value={value} onChange={onChange} disabled={disabled} placeholder={ph} title={field.dictName} />
    case 'date':
    case 'datetime':
      return <DateField type={field.fieldType} value={value} onChange={onChange} disabled={disabled} placeholder={ph} title={field.dictName} clearable={!field.required} />
    case 'cascader':
    case 'address':
      return <TreePicker data={tree} value={value} onChange={onChange} disabled={disabled} placeholder={ph} title={field.dictName} />
    case 'member':
      // 成员字段选人员（admin 各页面均以人员下拉插槽覆盖，这里直接用人员选择）
      return <PersonPicker value={value ?? null} onChange={(id) => onChange(id)} disabled={disabled} placeholder={ph} title={field.dictName} />
    case 'department':
      return <TreePicker data={tree} mode="leaf" valueKey="id" labelKey="name" value={value} onChange={onChange} disabled={disabled} placeholder={ph} title={field.dictName} />
    case 'file':
    case 'image':
      return <FilePicker value={fileNames(value)} onChange={(list) => onChange(fileNames(list))} accept={acceptOf(field.fileFormats)} disabled={disabled} toItem={(f) => f.name} />
    case 'switch':
      return <Switch checked={!!value} onChange={onChange} disabled={disabled} />
    case 'rate':
      return <Rate value={Number(value) || 0} onChange={onChange} readOnly={disabled} />
    case 'autoNumber':
      return <Input value={value ?? ''} placeholder="系统自动生成" readOnly />
    case 'stepper':
      return <Stepper value={Number(value) || 0} onChange={onChange} disabled={disabled} />
    default:
      return <Input type={INPUT_TYPES[field.fieldType] || 'text'} value={value ?? ''} onChange={onChange} placeholder={ph} disabled={disabled} maxLength={max} clearable />
  }
}
