/**
 * 客户表单的定制字段
 * - MultiPersonField：多选人员（交付负责人）
 * - AssigneesField：协同归属（人员 / 部门），本应归属人不可移除，人员候选排除主客户经理
 */
import { useMemo } from 'react'
import { Tag } from 'antd-mobile'
import PersonPicker from '@/components/common/PersonPicker'
import TreePicker from '@/components/common/TreePicker'
import { loadPeople } from '@/api/people'
import { getCustomerDeptTree } from '@/api/customer'
import { useRequest } from '@/hooks/useRequest'
import styles from '@/components/form/form.module.css'

/** 展平部门树：id → 名称 */
function flattenDept(nodes, map = new Map()) {
  for (const n of nodes || []) {
    map.set(n.id, n.name)
    if (n.children?.length) flattenDept(n.children, map)
  }
  return map
}

/** 人员与部门的名称数据 */
function useNames() {
  const people = useRequest(() => loadPeople().catch(() => []), 'people')
  const dept = useRequest(() => getCustomerDeptTree().then(({ data }) => data || []).catch(() => []), 'dept-tree')
  const personMap = useMemo(() => new Map((people.data || []).map((p) => [p.id, p])), [people.data])
  const deptMap = useMemo(() => flattenDept(dept.data), [dept.data])
  return { personMap, deptMap, deptTree: dept.data || [] }
}

/** 已选项标签：可移除（locked 时不可） */
function Chip({ text, locked, onRemove }) {
  return (
    <Tag
      color={locked ? 'primary' : 'default'}
      fill="outline"
      style={{ '--border-radius': '12px', padding: '4px 10px', fontSize: 14, marginRight: 6, marginBottom: 6 }}
      onClick={locked ? undefined : onRemove}
    >
      {text}{locked ? '（本应归属人）' : ' ×'}
    </Tag>
  )
}

/**
 * 多选人员（只能新加已启用人员）
 * @param {{value:number[], onChange:(ids:number[])=>void, placeholder?:string}} props
 */
export function MultiPersonField({ value = [], onChange, placeholder = '添加人员' }) {
  const { personMap } = useNames()
  const ids = Array.isArray(value) ? value : []
  return (
    <div>
      {ids.length > 0 && (
        <div>
          {ids.map((id) => (
            <Chip key={id} text={personMap.get(id)?.name || `人员${id}`} onRemove={() => onChange(ids.filter((x) => x !== id))} />
          ))}
        </div>
      )}
      <PersonPicker value={null} placeholder={placeholder} filter={(p) => !ids.includes(p.id)} onChange={(id) => id != null && onChange([...ids, id])} />
    </div>
  )
}

/**
 * 协同归属
 * @param {object} props
 * @param {{type:'user'|'dept', id:number, name?:string, isExpectedOwner?:boolean}[]} props.value
 * @param {(v:object[]) => void} props.onChange
 * @param {number|null} props.ownerId 主客户经理（不能再作为协同人员）
 */
export function AssigneesField({ value = [], onChange, ownerId }) {
  const { personMap, deptMap, deptTree } = useNames()
  const list = Array.isArray(value) ? value : []
  const has = (type, id) => list.some((a) => a.type === type && a.id === id)
  const nameOf = (a) => a.name || (a.type === 'dept' ? deptMap.get(a.id) : personMap.get(a.id)?.name) || `${a.type === 'dept' ? '部门' : '人员'}${a.id}`
  const remove = (a) => onChange(list.filter((x) => !(x.type === a.type && x.id === a.id)))

  return (
    <div>
      {list.length > 0 && (
        <div>
          {list.map((a) => (
            <Chip key={`${a.type}-${a.id}`} text={`${nameOf(a)}${a.type === 'dept' ? '（部门）' : ''}`} locked={a.isExpectedOwner} onRemove={() => remove(a)} />
          ))}
        </div>
      )}
      <PersonPicker
        value={null}
        placeholder="添加协同人员"
        filter={(p) => p.id !== ownerId && !has('user', p.id)}
        onChange={(id) => id != null && onChange([...list, { type: 'user', id }])}
      />
      <div className={styles.hint} style={{ marginTop: 0 }} />
      <TreePicker
        data={deptTree}
        mode="leaf"
        valueKey="id"
        labelKey="name"
        value={null}
        placeholder="添加协同部门"
        title="选择协同部门"
        isDisabled={(id) => has('dept', id)}
        onChange={(id) => id != null && onChange([...list, { type: 'dept', id }])}
      />
    </div>
  )
}
