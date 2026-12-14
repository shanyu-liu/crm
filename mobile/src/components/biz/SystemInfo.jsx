/**
 * SystemInfo - 表单里的只读系统信息（负责人、创建人等），新增时为当前登录人
 */
import FormGroup, { ReadonlyValue } from '@/components/form/FormGroup'
import FormRow from '@/components/form/FormRow'

/**
 * @param {object} props
 * @param {{label:string, value:string}[]} props.items
 */
export default function SystemInfo({ items }) {
  return (
    <FormGroup title="系统信息">
      {items.map((it) => (
        <FormRow key={it.label} label={it.label}>
          <ReadonlyValue value={it.value} />
        </FormRow>
      ))}
    </FormGroup>
  )
}
