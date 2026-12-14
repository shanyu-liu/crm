/**
 * TreePicker - 树形选择（逐级下钻，可选到任意层级；可选多选）
 * 用于地区（省/市）、级联字典、部门、上级客户等树数据
 * 单选值为路径数组（pathValue）或节点值（leafValue）；多选值为路径数组的数组
 */
import { useMemo, useState } from 'react'
import { List, Checkbox } from 'antd-mobile'
import { RightOutline } from 'antd-mobile-icons'
import PopupPanel from './PopupPanel'
import PickerTrigger from './PickerTrigger'
import styles from './common.module.css'

/** 统一节点：{ value, label, children } */
const normalize = (nodes, valueKey, labelKey) =>
  (nodes || []).map((n) => ({
    value: n[valueKey] ?? n.value ?? n.id,
    label: n[labelKey] ?? n.label ?? n.name,
    raw: n,
    children: n.children?.length ? normalize(n.children, valueKey, labelKey) : undefined
  }))

/** 深度优先查找值对应的路径（节点数组） */
function findPath(nodes, target, trail = []) {
  for (const n of nodes) {
    const next = [...trail, n]
    if (String(n.value) === String(target)) return next
    if (n.children) {
      const hit = findPath(n.children, target, next)
      if (hit) return hit
    }
  }
  return null
}

/** 统计值相同的节点数（如同名部门），用于判断按值回显的层级路径是否可靠 */
function countValue(nodes, target) {
  return nodes.reduce((n, x) => n + (String(x.value) === String(target) ? 1 : 0) + (x.children ? countValue(x.children, target) : 0), 0)
}

/** 全树按名称搜索，返回 [{ path, node }] */
function searchTree(nodes, keyword, trail = [], out = []) {
  for (const n of nodes) {
    const next = [...trail, n]
    if (String(n.label).includes(keyword)) out.push({ path: next, node: n })
    if (n.children) searchTree(n.children, keyword, next, out)
  }
  return out
}

/**
 * @param {object} props
 * @param {object[]} props.data 树数据
 * @param {any} props.value
 * @param {(v:any, node?:object) => void} props.onChange
 * @param {'path'|'leaf'} [props.mode] path：值为路径数组；leaf：值为节点自身值
 * @param {boolean} [props.multiple] 多选（仅 path 模式），值为路径数组的数组
 * @param {string} [props.valueKey] 节点值字段，默认 value / id
 * @param {string} [props.labelKey] 节点名称字段，默认 label / name
 * @param {(v:any) => boolean} [props.isDisabled] 节点是否不可选
 */
export default function TreePicker({ data, value, onChange, mode = 'path', multiple, valueKey = 'value', labelKey = 'label', isDisabled, disabled, placeholder, title = '请选择' }) {
  const tree = useMemo(() => normalize(data, valueKey, labelKey), [data, valueKey, labelKey])
  const [visible, setVisible] = useState(false)
  const [trail, setTrail] = useState([])
  const [keyword, setKeyword] = useState('')
  const [draft, setDraft] = useState([])

  // 当前值转为展示文本
  const pathText = (p) => (Array.isArray(p) ? p.join('/') : '')
  const text = (() => {
    if (multiple) return (Array.isArray(value) ? value : []).map(pathText).join('、')
    if (mode === 'path') return pathText(value)
    if (value == null || value === '') return ''
    // 有同值节点（如同名部门）时无法确定是哪一个，只显示值本身，不显示可能错误的层级路径
    if (countValue(tree, value) > 1) return String(value)
    return findPath(tree, value)?.map((n) => n.label).join('/') || String(value)
  })()

  const level = trail.length ? trail[trail.length - 1].children || [] : tree
  const rows = keyword.trim() ? searchTree(tree, keyword.trim()).slice(0, 100) : null
  const pathOf = (nodes) => nodes.map((n) => n.value)
  const draftHas = (p) => draft.some((d) => pathText(d) === pathText(p))

  // 选中某节点：多选切换勾选；单选写回并关闭
  const pick = (nodes) => {
    const node = nodes[nodes.length - 1]
    if (isDisabled?.(node.value)) return
    if (multiple) {
      const p = pathOf(nodes)
      setDraft(draftHas(p) ? draft.filter((d) => pathText(d) !== pathText(p)) : [...draft, p])
      return
    }
    onChange(mode === 'path' ? pathOf(nodes) : node.value, node.raw)
    setVisible(false)
  }

  const open = () => {
    setTrail([])
    setKeyword('')
    setDraft(multiple && Array.isArray(value) ? value : [])
    setVisible(true)
  }

  const renderRow = (nodes, key, sub) => {
    const node = nodes[nodes.length - 1]
    const off = isDisabled?.(node.value)
    return (
      <List.Item
        key={key}
        disabled={off}
        prefix={multiple ? <Checkbox checked={draftHas(pathOf(nodes))} onClick={(e) => { e.stopPropagation(); pick(nodes) }} /> : undefined}
        description={sub}
        extra={!rows && node.children ? (
          <button type="button" className={styles.popupAction} onClick={(e) => { e.stopPropagation(); setTrail(nodes) }} aria-label={`展开${node.label}`}>
            下级 <RightOutline />
          </button>
        ) : undefined}
        onClick={() => pick(nodes)}
      >
        {node.label}
      </List.Item>
    )
  }

  return (
    <>
      <PickerTrigger text={text} placeholder={placeholder} disabled={disabled} onClick={open} />
      <PopupPanel
        visible={visible}
        title={title}
        onClose={() => setVisible(false)}
        onConfirm={multiple ? () => { onChange(draft); setVisible(false) } : undefined}
        search={keyword}
        onSearch={setKeyword}
      >
        {!rows && trail.length > 0 && (
          <nav className={styles.crumbs} aria-label="层级">
            <button type="button" className={styles.crumb} onClick={() => setTrail([])}>全部</button>
            {trail.map((n, i) => (
              <button type="button" key={`${i}:${String(n.value)}`} className={styles.crumb} onClick={() => setTrail(trail.slice(0, i + 1))}>
                / {n.label}
              </button>
            ))}
          </nav>
        )}
        <List>
          {rows
            ? rows.map(({ path }, i) => renderRow(path, `${i}:${pathText(pathOf(path))}`, path.length > 1 ? path.slice(0, -1).map((n) => n.label).join('/') : undefined))
            : level.map((n, i) => renderRow([...trail, n], `${i}:${String(n.value)}`))}
        </List>
      </PopupPanel>
    </>
  )
}
