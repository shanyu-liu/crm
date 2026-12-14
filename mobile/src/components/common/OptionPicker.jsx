/**
 * OptionPicker - 枚举选项选择（移动端标准：点击行 → 底部弹出选项列表）
 * 单选：点选即关闭；多选：勾选后点「确定」；选项多时可搜索
 * inline=true 时平铺为紧凑的胶囊点选（只用于 2~4 个短选项、在上下结构的行里，如跟进方式）
 */
import { useMemo, useState } from 'react'
import { CheckList } from 'antd-mobile'
import PopupPanel from './PopupPanel'
import PickerTrigger from './PickerTrigger'
import styles from './common.module.css'

/**
 * @param {object} props
 * @param {{label:string, value:any}[]} props.options
 * @param {any} props.value 单选为值，多选为数组
 * @param {(v:any) => void} props.onChange
 * @param {boolean} [props.multiple]
 * @param {boolean} [props.inline] 平铺胶囊点选
 * @param {boolean} [props.disabled]
 * @param {string} [props.placeholder]
 * @param {string} [props.title] 弹层标题
 */
export default function OptionPicker({ options = [], value, onChange, multiple, inline, disabled, placeholder, title = '请选择' }) {
  const [visible, setVisible] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [draft, setDraft] = useState([])

  // 以字符串值比较，选中后再映射回原值（编码可能是数字）；key 不在选项里（如停用项）时从原值找回
  const byKey = useMemo(() => new Map(options.map((o) => [String(o.value), o.value])), [options])
  const selectedKeys = useMemo(() => {
    if (multiple) return (Array.isArray(value) ? value : []).map(String)
    return value == null || value === '' ? [] : [String(value)]
  }, [value, multiple])
  const keyToValue = (k) => {
    if (byKey.has(k)) return byKey.get(k)
    const prev = (Array.isArray(value) ? value : [value]).find((x) => String(x) === k)
    return prev === undefined ? k : prev
  }
  const toValue = (keys) => (multiple ? keys.map(keyToValue) : keys.length ? keyToValue(keys[0]) : undefined)

  if (inline) {
    const toggle = (k) => {
      if (disabled) return
      if (multiple) onChange(toValue(selectedKeys.includes(k) ? selectedKeys.filter((x) => x !== k) : [...selectedKeys, k]))
      else onChange(toValue([k]))
    }
    return (
      <div className={styles.chips} role={multiple ? 'group' : 'radiogroup'}>
        {options.map((o) => {
          const k = String(o.value)
          const on = selectedKeys.includes(k)
          return (
            <button key={k} type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={on} disabled={disabled} className={on ? `${styles.chip} ${styles.chipOn}` : styles.chip} onClick={() => toggle(k)}>
              {o.label}
            </button>
          )
        })}
      </div>
    )
  }

  const text = options.filter((o) => selectedKeys.includes(String(o.value))).map((o) => o.label).join('、')
  const shown = keyword ? options.filter((o) => o.label.includes(keyword.trim())) : options

  // 打开弹层：多选先拷贝已选项作为草稿，确定后才写回
  const open = () => {
    setKeyword('')
    setDraft(selectedKeys)
    setVisible(true)
  }

  return (
    <>
      <PickerTrigger text={text} placeholder={placeholder} disabled={disabled} onClick={open} />
      <PopupPanel
        visible={visible}
        title={title}
        onClose={() => setVisible(false)}
        onConfirm={multiple ? () => { onChange(toValue(draft)); setVisible(false) } : undefined}
        search={keyword}
        onSearch={options.length > 10 ? setKeyword : undefined}
      >
        <CheckList
          multiple={multiple}
          value={multiple ? draft : selectedKeys}
          onChange={(keys) => {
            if (multiple) return setDraft(keys)
            onChange(toValue(keys))
            setVisible(false)
          }}
        >
          {shown.map((o) => (
            <CheckList.Item key={String(o.value)} value={String(o.value)}>{o.label}</CheckList.Item>
          ))}
        </CheckList>
      </PopupPanel>
    </>
  )
}
