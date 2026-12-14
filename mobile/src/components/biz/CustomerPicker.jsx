/**
 * CustomerPicker - 所属客户选择：按名称搜索（只含审批通过的客户），最近选过的排前面
 * 数据：GET /admin/crm/customer/options
 */
import { useMemo, useState } from 'react'
import { CheckList, DotLoading, Empty } from 'antd-mobile'
import { getCustomerOptions } from '@/api/clue'
import { useRecent } from '@/hooks/useRecent'
import { useRequest } from '@/hooks/useRequest'
import PopupPanel from '@/components/common/PopupPanel'
import PickerTrigger from '@/components/common/PickerTrigger'
import styles from '@/components/common/common.module.css'

const idOf = (c) => c.id

/**
 * @param {object} props
 * @param {number|null} props.value 客户编号
 * @param {string} [props.valueName] 当前客户名称（回显）
 * @param {(id:number|null, customer?:object) => void} props.onChange
 */
export default function CustomerPicker({ value, valueName, onChange, disabled, placeholder = '请选择所属客户', title = '选择客户' }) {
  const [visible, setVisible] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [recent, pushRecent] = useRecent('customer', idOf)
  const { data, loading } = useRequest(
    () => getCustomerOptions().then(({ data: d }) => d || []).catch(() => []),
    visible || (value != null && !valueName) ? 'customer-options' : null
  )
  const all = useMemo(() => data || [], [data])

  // 搜索按名称包含；不搜索时最近选过的排前面
  const shown = useMemo(() => {
    const kw = keyword.trim()
    if (kw) return all.filter((c) => c.name?.includes(kw))
    const ids = recent.map(idOf)
    const head = ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
    return [...head, ...all.filter((c) => !ids.includes(c.id))]
  }, [all, keyword, recent])

  // 有编号却取不到名称时不显示占位（如筛选的「全部」），免得看起来没选：选项未到显示加载中，到了仍找不到（客户已不可选或选项加载失败）显示已选提示
  const name = valueName || all.find((c) => c.id === value)?.name || ''
  const text = name || (value == null ? '' : loading || !data ? '加载中…' : '已选客户（名称未能显示）')
  // 只有名称没有编号时（如筛选条件按名称存），按名称勾出当前已选的客户
  const checkedId = value ?? (valueName ? all.find((c) => c.name === valueName)?.id : null) ?? null

  const pick = (key) => {
    const c = all.find((x) => String(x.id) === key)
    if (!c) return
    pushRecent({ id: c.id })
    onChange(c.id, c)
    setVisible(false)
  }

  return (
    <>
      <PickerTrigger text={text} placeholder={placeholder} disabled={disabled} onClick={() => { setKeyword(''); setVisible(true) }} />
      <PopupPanel visible={visible} title={title} onClose={() => setVisible(false)} search={keyword} onSearch={setKeyword} searchPlaceholder="输入客户名称">
        {loading && !data && <div className={styles.sectionLabel}><DotLoading /> 加载中</div>}
        {data && !shown.length && <Empty description="没有匹配的客户" />}
        <CheckList value={checkedId == null ? [] : [String(checkedId)]} onChange={(keys) => keys.length && pick(keys[0])}>
          {shown.slice(0, 200).map((c) => (
            <CheckList.Item key={c.id} value={String(c.id)} description={[c.customerGrade && `${c.customerGrade} 级`, c.industryLine].filter(Boolean).join(' · ')}>
              {c.name}
            </CheckList.Item>
          ))}
        </CheckList>
      </PopupPanel>
    </>
  )
}
