/**
 * VisitCustomerPicker - 拜访选客户：按名称搜索，最近拜访过的排前面
 * 候选来自客户组织树（GET /admin/crm/customer/tree），选中后回传节点，用于带出上级 / 下级 / 客户等级
 */
import { useMemo, useState } from 'react'
import { CheckList, DotLoading, Empty } from 'antd-mobile'
import PopupPanel from '@/components/common/PopupPanel'
import PickerTrigger from '@/components/common/PickerTrigger'
import { useRecent } from '@/hooks/useRecent'
import styles from '@/components/common/common.module.css'
import { flattenTree } from './visitRules'

const idOf = (c) => c.id

/**
 * @param {object} props
 * @param {object[]|undefined} props.tree 客户树（未加载为 undefined）
 * @param {number|null} props.value
 * @param {string} [props.valueName]
 * @param {(node:object|null) => void} props.onChange
 */
export default function VisitCustomerPicker({ tree, value, valueName, onChange, disabled }) {
  const [visible, setVisible] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [recent] = useRecent('visitCustomer', idOf)
  const all = useMemo(() => flattenTree(tree), [tree])

  // 搜索按名称包含；不搜索时最近拜访过的排前面
  const shown = useMemo(() => {
    const kw = keyword.trim()
    if (kw) return all.filter((c) => c.name?.includes(kw))
    const ids = recent.map(idOf)
    const head = ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
    return [...head, ...all.filter((c) => !ids.includes(c.id))]
  }, [all, keyword, recent])
  const recentIds = new Set(recent.map(idOf))

  const pick = (key) => {
    const node = all.find((c) => String(c.id) === key)
    if (!node) return
    onChange(node)
    setVisible(false)
  }

  return (
    <>
      <PickerTrigger text={valueName || all.find((c) => c.id === value)?.name || ''} placeholder="请选择客户" disabled={disabled} onClick={() => { setKeyword(''); setVisible(true) }} />
      <PopupPanel visible={visible} title="选择客户" onClose={() => setVisible(false)} search={keyword} onSearch={setKeyword} searchPlaceholder="输入客户名称">
        {!tree && <div className={styles.sectionLabel}><DotLoading /> 加载中</div>}
        {tree && !shown.length && <Empty description="没有匹配的客户" />}
        <CheckList value={value == null ? [] : [String(value)]} onChange={(keys) => keys.length && pick(keys[0])}>
          {shown.slice(0, 200).map((c) => (
            <CheckList.Item
              key={c.id}
              value={String(c.id)}
              description={[!keyword && recentIds.has(c.id) ? '最近拜访' : '', c.parentName && `上级：${c.parentName}`, c.customerGrade && `${c.customerGrade} 级`].filter(Boolean).join(' · ')}
            >
              {c.name}
            </CheckList.Item>
          ))}
        </CheckList>
      </PopupPanel>
    </>
  )
}
