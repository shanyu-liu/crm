/**
 * PersonPicker - 人员选择：按姓名、拼音首字母、工号搜索，最近选过的排前面
 * 默认只列启用人员（与后台分配口径一致）
 */
import { useMemo, useState } from 'react'
import { CheckList, DotLoading, Empty } from 'antd-mobile'
import { loadPeople } from '@/api/people'
import { useRecent } from '@/hooks/useRecent'
import { useRequest } from '@/hooks/useRequest'
import PopupPanel from './PopupPanel'
import PickerTrigger from './PickerTrigger'
import styles from './common.module.css'

const idOf = (p) => p.id

/**
 * @param {object} props
 * @param {number|null|number[]} props.value 人员编号；多选时为编号数组
 * @param {(id:number|null|number[], person?:object|object[]) => void} props.onChange 多选时回传编号数组与人员数组
 * @param {string} [props.valueName] 当前值对应的姓名（人员列表未加载时用于回显，仅单选）
 * @param {boolean} [props.includeDisabled] 是否列出停用人员
 * @param {(p:object) => boolean} [props.filter] 额外过滤
 * @param {boolean} [props.multiple] 多选：勾选后点「确定」才写回
 */
export default function PersonPicker({ value, onChange, valueName, includeDisabled, filter, multiple, disabled, placeholder = '请选择人员', title = '选择人员' }) {
  const [visible, setVisible] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [draft, setDraft] = useState([])
  const [recent, pushRecent] = useRecent('person', idOf)
  // 多选时统一按数组处理，非数组视为未选
  const ids = multiple ? (Array.isArray(value) ? value : []) : null
  const hasValue = multiple ? ids.length > 0 : value != null
  // 有值（需回显姓名）或打开弹层时才拉人员
  const { data, loading } = useRequest(() => loadPeople().catch(() => []), visible || hasValue ? 'people' : null)
  const people = useMemo(() => data || [], [data])

  const candidates = useMemo(
    () => people.filter((p) => (includeDisabled || p.status === 1) && (!filter || filter(p))),
    [people, includeDisabled, filter]
  )

  // 搜索时按姓名/首字母/工号匹配；不搜索时最近选过的排前面
  const shown = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (kw) return candidates.filter((p) => p.name?.includes(kw) || p.letters.includes(kw) || String(p.code).toLowerCase().includes(kw))
    const recentIds = recent.map(idOf)
    const head = recentIds.map((id) => candidates.find((p) => p.id === id)).filter(Boolean)
    return [...head, ...candidates.filter((p) => !recentIds.includes(p.id))]
  }, [candidates, keyword, recent])

  // 多选时姓名用「、」连接；有已选编号却取不到姓名时不显示占位（如筛选的「全部」），免得看起来没选：
  // 人员列表未到显示加载中，到了仍找不到（人员已不在列表或列表加载失败）显示已选提示
  const names = multiple ? ids.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean) : []
  const singleName = multiple ? '' : people.find((p) => p.id === value)?.name || valueName || ''
  const pending = loading || !data
  const multiText = () => {
    if (names.length === ids.length) return names.join('、')
    if (pending) return '加载中…'
    return names.length ? `${names.join('、')} 等 ${ids.length} 人` : `已选 ${ids.length} 人（姓名未能显示）`
  }
  const singleText = () => singleName || (value == null ? '' : pending ? '加载中…' : '已选人员（姓名未能显示）')
  const text = multiple ? multiText() : singleText()
  // 只有姓名没有编号时（如筛选条件按姓名存），仅在姓名唯一时勾出当前已选的人，同名不猜人
  const namedPeople = !multiple && value == null && valueName ? people.filter((p) => p.name === valueName) : []
  const checkedId = multiple ? null : value ?? (namedPeople.length === 1 ? namedPeople[0].id : null)

  // 单选：选中即关闭
  const pick = (id) => {
    const person = people.find((p) => String(p.id) === id)
    if (!person) return
    pushRecent({ id: person.id })
    onChange(person.id, person)
    setVisible(false)
  }

  // 多选：点「确定」才写回；人员列表里找不到的已选编号（如列表未加载）原样保留
  const confirm = () => {
    const nextIds = draft
      .map((k) => people.find((p) => String(p.id) === k)?.id ?? ids.find((id) => String(id) === k))
      .filter((id) => id != null)
    const persons = nextIds.map((id) => people.find((p) => p.id === id)).filter(Boolean)
    persons.forEach((p) => pushRecent({ id: p.id }))
    onChange(nextIds, persons)
    setVisible(false)
  }

  // 打开弹层：多选先拷贝已选项作为草稿
  const open = () => {
    setKeyword('')
    if (multiple) setDraft(ids.map(String))
    setVisible(true)
  }

  return (
    <>
      <PickerTrigger text={text} placeholder={placeholder} disabled={disabled} onClick={open} />
      <PopupPanel visible={visible} title={title} onClose={() => setVisible(false)} onConfirm={multiple ? confirm : undefined} search={keyword} onSearch={setKeyword} searchPlaceholder="姓名 / 拼音首字母 / 工号">
        {loading && !data && <div className={styles.sectionLabel}><DotLoading /> 加载中</div>}
        {data && !shown.length && <Empty description="没有匹配的人员" />}
        <CheckList
          multiple={!!multiple}
          value={multiple ? draft : checkedId == null ? [] : [String(checkedId)]}
          onChange={(keys) => (multiple ? setDraft(keys) : keys.length && pick(keys[0]))}
        >
          {shown.map((p) => (
            <CheckList.Item key={p.id} value={String(p.id)} description={[p.dept, p.code].filter(Boolean).join(' · ')}>
              {p.name}{p.status !== 1 ? '（已停用）' : ''}
            </CheckList.Item>
          ))}
        </CheckList>
      </PopupPanel>
    </>
  )
}
