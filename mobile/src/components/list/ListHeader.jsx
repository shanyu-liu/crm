/**
 * ListHeader - 列表页头部（原型 .sbar.top + .segbar）：吸顶的「搜索框 + 筛选 + 新增」一行，下方分段切换（按用户意见不显示「共 N 条」）
 * 列表页里搜索框只做入口，点击进入搜索二级页（与点「+」进新增页一样直接切页）；
 * 在搜索二级页内渲染为「搜索框 + 搜索按钮」（与「写跟进 · 选择对象」页一致），结果就地显示在搜索页
 */
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, SearchBar } from 'antd-mobile'
import Icon from '@/components/common/Icon'
import Segmented from '@/components/layout/Segmented'
import { useListSearch } from './ListSearchContext'
import styles from './ListHeader.module.css'

/** 搜索框入口（原型 .sin）：点击跳到搜索二级页，searchKey 标识来源列表 */
function SearchEntry({ placeholder, searchKey }) {
  const navigate = useNavigate()
  const open = () => navigate(`/list-search?key=${encodeURIComponent(searchKey)}`)

  return (
    <div className={styles.sin} role="search">
      <button type="button" className={styles.trigger} aria-label={placeholder} onClick={open}>
        <Icon name="search" size={16} className={styles.sinIcon} />
        <span className={styles.ph}>{placeholder}</span>
      </button>
    </div>
  )
}

/** 搜索二级页的搜索栏：点「搜索」或键盘搜索键提交，结果留在本页；清除即回到等待输入 */
function SearchInput({ placeholder }) {
  const { keyword, setKeyword } = useListSearch()
  // 输入框内容；从结果进详情再返回时回填已提交的搜索词
  const [input, setInput] = useState(keyword)
  const inputRef = useRef(null)

  // 提交：收起键盘（iOS 点按钮不会自动失焦），去首尾空格后回填输入框
  const submit = () => {
    inputRef.current?.blur()
    const v = input.trim()
    setInput(v)
    setKeyword(v)
  }

  return (
    <div className={styles.sbar}>
      <SearchBar
        ref={inputRef}
        className={styles.sfield}
        autoFocus={!keyword}
        value={input}
        onChange={setInput}
        placeholder={placeholder}
        onSearch={submit}
        onClear={() => { setInput(''); setKeyword('') }}
      />
      <Button size="small" color="primary" onClick={submit}>搜索</Button>
    </div>
  )
}

/**
 * @param {object} props
 * @param {string} [props.placeholder]
 * @param {number} [props.filterCount] 已生效的筛选条件数（右上徽标）
 * @param {() => void} [props.onFilter] 打开筛选子页面；不传则不显示筛选按钮
 * @param {{label:string, onClick:() => void}} [props.add] 新增按钮
 * @param {{options:{value:string,label:string}[], value:string, onChange:(v:string) => void}} [props.segment] 分段切换
 * @param {boolean} [props.embedded] 嵌入底部页签：顶部留出安全区
 * @param {string} props.searchKey 来源列表标识，搜索二级页据此复用对应列表
 */
export default function ListHeader({ placeholder = '搜索', filterCount = 0, onFilter, add, segment, embedded, searchKey }) {
  const search = useListSearch()
  // 搜索二级页：只有搜索栏，不显示筛选、新增和分段
  if (search) return <SearchInput placeholder={placeholder} />

  const fbtnCls = filterCount > 0 ? `${styles.fbtn} ${styles.fOn}` : styles.fbtn
  return (
    <div className={embedded ? `${styles.head} ${styles.embedded}` : styles.head}>
      <div className={styles.srow}>
        <SearchEntry placeholder={placeholder} searchKey={searchKey} />
        {onFilter && (
          <button type="button" className={fbtnCls} onClick={onFilter} aria-label={filterCount > 0 ? `筛选，已选 ${filterCount} 项` : '筛选'}>
            筛选
            <Icon name="chev-d" size={14} />
            {filterCount > 0 && <em className={styles.bd} aria-hidden="true">{filterCount}</em>}
          </button>
        )}
        {add && (
          <button type="button" className={styles.add} aria-label={add.label} onClick={add.onClick}>
            <Icon name="plus" size={20} />
          </button>
        )}
      </div>
      {segment && (
        <div className={styles.segbar}>
          <Segmented bare className={styles.seg} options={segment.options} value={segment.value} onChange={segment.onChange} />
        </div>
      )}
    </div>
  )
}