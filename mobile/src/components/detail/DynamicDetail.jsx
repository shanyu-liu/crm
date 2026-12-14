/**
 * DynamicDetail - 按字段编排渲染只读详情（对应 admin DynamicDetail）
 * 取值顺序：renderValue 覆盖 → tagMaps 标签 → valueMaps 文案 → 按字段类型格式化 → 原值；空值显示「-」
 */
import { useMemo } from 'react'
import { DotLoading } from 'antd-mobile'
import StatusTag from '@/components/common/StatusTag'
import { applyLinkage } from '@admin/components/DynamicForm/linkageEngine'
import { loadPlacement, fieldKey } from '@/components/dynamic/fieldSource'
import { useRequest } from '@/hooks/useRequest'
import { formatAmount, formatFiles, formatRegion, isEmpty } from '@/utils/format'
import { tagColorOf } from '@/utils/tag'
import { DetailItem } from './DetailSection'
import styles from './detail.module.css'

const NONE = { fields: [], rules: [] }

/** 按字段类型格式化原值 */
function formatByType(f, v) {
  if (isEmpty(v)) return ''
  switch (f.fieldType) {
    case 'amount':
      return formatAmount(v)
    case 'address':
    case 'cascader':
      return formatRegion(v)
    case 'file':
    case 'image':
      return formatFiles(v)
    case 'switch':
      return v ? '是' : '否'
    default:
      return Array.isArray(v) ? v.join('、') : String(v)
  }
}

/**
 * @param {object} props
 * @param {{menu:string, subPage:string, subModule:string}} props.loc
 * @param {object} props.entity 记录
 * @param {Record<string, Record<string,{label:string,tagType?:string,type?:string}>>} [props.tagMaps]
 * @param {Record<string, Record<string,string>>} [props.valueMaps]
 * @param {(field:object, value:any, entity:object) => React.ReactNode|undefined} [props.renderValue]
 * @param {string[]} [props.hiddenCodes]
 * @param {boolean} [props.linkage] 是否按联动规则显隐
 */
export default function DynamicDetail({ loc, entity, tagMaps = {}, valueMaps = {}, renderValue, hiddenCodes = [], linkage = false }) {
  const { data, loading } = useRequest(
    () => loadPlacement(loc, { withLinkage: linkage }).catch(() => NONE),
    `${loc.menu}/${loc.subPage}/${loc.subModule}/${linkage}`
  )
  const { fields, rules } = data || NONE

  const visible = useMemo(() => {
    const linked = applyLinkage(fields, rules, entity || {})
    return linked.filter((f) => !hiddenCodes.includes(fieldKey(f)))
  }, [fields, rules, entity, hiddenCodes])

  if (loading && !data) return <div className={styles.item}><DotLoading /></div>

  return visible.map((f) => {
    const key = fieldKey(f)
    const raw = entity?.[key]
    let node = renderValue?.(f, raw, entity)
    if (node === undefined) {
      const tag = tagMaps[key]?.[String(raw)]
      if (tag) node = <StatusTag color={tagColorOf(tag.tagType || tag.type)}>{tag.label}</StatusTag>
      else node = valueMaps[key]?.[String(raw)] ?? formatByType(f, raw)
    }
    return <DetailItem key={f.id} label={f.dictName} value={node} />
  })
}
