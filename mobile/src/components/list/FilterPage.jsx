/**
 * FilterPage - 列表筛选子页面（原型 pgFilter）：右侧滑入的全屏页，底部「重置 / 查看结果」
 * 单选 / 多选平铺为胶囊（选项过多时改为点选弹层）；文本、日期区间、人员，以及人员 / 客户 / 部门名称用输入框样式的控件
 * 草稿编辑，点「查看结果」才生效；「重置」回到默认条件（如待分配默认「待分配」），不是全部清空
 */
import { useState } from 'react'
import { Button, Input, Popup } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import OptionPicker from '@/components/common/OptionPicker'
import DateRangeField from '@/components/common/DateRangeField'
import PersonPicker from '@/components/common/PersonPicker'
import TreePicker from '@/components/common/TreePicker'
// 所在区域条件与线索录入、区域市场人员映射共用同一套省市字典
import { CHINA_REGIONS } from '@admin/utils/constants/chinaRegion'
import CustomerPicker from '@/components/biz/CustomerPicker'
import { loadDeptTree } from '@/components/dynamic/fieldSource'
import { useRequest } from '@/hooks/useRequest'
import { isEmptyValue } from './filterRules'
import styles from './FilterPage.module.css'

// 超过这个数量的选项（如创建人）平铺会占满整屏，改用点选弹层
const MAX_CHIPS = 12

/** 胶囊组：单选带「全部」；编码可能是数字，按字符串比较后映射回原值 */
function Chips({ f, value, onChange }) {
  const multi = f.type === 'multi'
  const keys = multi ? (Array.isArray(value) ? value : []).map(String) : isEmptyValue(value) ? [] : [String(value)]
  const valueOf = (k) => f.options.find((o) => String(o.value) === k)?.value
  const toggle = (k) => {
    if (multi) onChange((keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k]).map(valueOf))
    else onChange(valueOf(k))
  }
  const chip = (key, label, on, onClick) => (
    <button key={key} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className={on ? `${styles.opt} ${styles.on}` : styles.opt} onClick={onClick}>
      {label}
    </button>
  )
  return (
    <div className={styles.opts} role={multi ? 'group' : 'radiogroup'} aria-label={f.label}>
      {!multi && chip('__all__', '全部', !keys.length, () => onChange(undefined))}
      {f.options.map((o) => chip(String(o.value), o.label, keys.includes(String(o.value)), () => toggle(String(o.value))))}
    </div>
  )
}

/** 部门名称：按上下级层级选，任一层级可选，条件值为部门名称；部门树走共享缓存，反复打开筛选页不重复请求 */
function DeptNameField({ value, onChange, title }) {
  const { data } = useRequest(loadDeptTree, 'dept-tree')
  return <TreePicker data={data || []} mode="leaf" valueKey="name" labelKey="name" value={value} onChange={onChange} title={title} placeholder="全部" />
}

/** 名称型条件的外框：有值时在右侧给「清除」，只清这一项，不必用「重置」清掉全部条件 */
function NameField({ value, onChange, children }) {
  return (
    <div className={styles.field}>
      {children}
      {!isEmptyValue(value) && (
        <button type="button" className={styles.clear} aria-label="清除" onClick={() => onChange(undefined)}>×</button>
      )}
    </div>
  )
}

/** 单个条件的控件 */
function Control({ f, value, onChange }) {
  // 名称型条件：从已有人员 / 客户 / 部门中选，条件值仍是名称，与原文本条件的查询参数一致
  if (f.type === 'personName') {
    return (
      <NameField value={value} onChange={onChange}>
        <PersonPicker includeDisabled value={null} valueName={value || ''} onChange={(id, p) => onChange(p?.name)} placeholder="全部" title={`选择${f.label}`} />
      </NameField>
    )
  }
  if (f.type === 'customerName') {
    return (
      <NameField value={value} onChange={onChange}>
        <CustomerPicker value={null} valueName={value || ''} onChange={(id, c) => onChange(c?.name)} placeholder="全部" title={`选择${f.label}`} />
      </NameField>
    )
  }
  // 客户编号型条件：条件值为客户编号，名称由选择器按编号回显
  if (f.type === 'customer') {
    return (
      <NameField value={value} onChange={onChange}>
        <CustomerPicker value={value ?? null} onChange={(id) => onChange(id)} placeholder="全部" title={`选择${f.label}`} />
      </NameField>
    )
  }
  // 省市条件：可只选到省，条件值为省市路径数组；未选视为不限
  if (f.type === 'region') {
    return (
      <NameField value={value} onChange={onChange}>
        <TreePicker data={CHINA_REGIONS} mode="path" value={value} onChange={(v) => onChange(Array.isArray(v) && v.length ? v : undefined)} placeholder="全部" title={`选择${f.label}`} />
      </NameField>
    )
  }
  if (f.type === 'deptName') return <NameField value={value} onChange={onChange}><DeptNameField value={value} onChange={onChange} title={`选择${f.label}`} /></NameField>
  if (f.type === 'select' || f.type === 'multi') {
    const options = f.options || []
    // picker=true 时固定用点选弹层（如创建人，与负责人同为输入框样式），不随选项数量切换为胶囊
    if (!f.picker && options.length <= MAX_CHIPS) return <Chips f={{ ...f, options }} value={value} onChange={onChange} />
    return (
      <div className={styles.field}>
        <OptionPicker multiple={f.type === 'multi'} options={options} value={value} onChange={onChange} title={f.label} placeholder="全部" />
      </div>
    )
  }
  if (f.type === 'dateRange') return <div className={styles.field}><DateRangeField value={value} onChange={onChange} /></div>
  if (f.type === 'person') {
    return (
      <div className={styles.field}>
        {/* multiple=true 时条件值为人员编号数组，全部取消勾选视为「不限」 */}
        <PersonPicker
          includeDisabled
          multiple={!!f.multiple}
          filter={f.personFilter}
          value={f.multiple ? value : value ?? null}
          onChange={(id) => onChange(f.multiple && !id.length ? undefined : id)}
          placeholder={f.placeholder || '全部'}
        />
      </div>
    )
  }
  return (
    <div className={styles.field}>
      <Input className={styles.input} value={value ?? ''} onChange={onChange} placeholder={`请输入${f.label}`} clearable />
    </div>
  )
}

/** 弹层内容：随弹层关闭销毁，下次打开从当前生效的条件重新起草 */
function FilterBody({ title, filters, values, defaults, onClose, onApply }) {
  const [draft, setDraft] = useState(values)
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }))
  const reset = () => setDraft((d) => ({ ...d, ...Object.fromEntries(filters.map((f) => [f.key, defaults[f.key]])) }))
  // 文本条件去掉首尾空格，只输入空格视为未填，避免筛选徽标误计
  const apply = () => {
    const next = { ...draft }
    filters.forEach((f) => {
      if (f.type === 'text' && typeof next[f.key] === 'string') next[f.key] = next[f.key].trim() || undefined
    })
    onApply(next)
    onClose()
  }
  const footer = (
    <>
      <Button onClick={reset}>重置</Button>
      <Button color="primary" onClick={apply}>查看结果</Button>
    </>
  )
  return (
    <SubPage title={title} footer={footer} onBack={() => { onClose(); return false }}>
      <div className={styles.body}>
        <section className={styles.sec}>
          {filters.map((f) => (
            <div key={f.key} className={styles.group}>
              <div className={styles.fl}>{f.label}</div>
              <Control f={f} value={draft[f.key]} onChange={set(f.key)} />
            </div>
          ))}
        </section>
      </div>
    </SubPage>
  )
}

/**
 * 筛选项配置：{ key, label, type: 'text'|'select'|'multi'|'dateRange'|'person'|'personName'|'customer'|'customerName'|'deptName'|'region', options?, personFilter?, placeholder? }（placeholder 仅 person 用，缺省「全部」）
 * personName / customerName / deptName 从已有人员 / 客户 / 部门中选，条件值为名称字符串
 * region 按省市字典 CHINA_REGIONS 逐级选（可只选到省），条件值为省市路径数组
 * customer 从已审批通过的客户中选，条件值为客户编号（与按客户名称搜索可同时生效）
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {object[]} props.filters
 * @param {object} props.values 当前生效的条件
 * @param {object} [props.defaults] 默认条件，「重置」回到这里
 * @param {string} [props.title]
 * @param {() => void} props.onClose
 * @param {(v:object) => void} props.onApply
 */
export default function FilterPage({ visible, filters, values, defaults = {}, title = '筛选', onClose, onApply }) {
  // 关闭动画约 300ms 结束后才销毁内容，期间重新打开会残留上次草稿；每次打开换一个 key，强制重新起草
  const [openSeq, setOpenSeq] = useState(0)
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (visible) setOpenSeq((s) => s + 1)
  }
  return (
    <Popup visible={visible} position="right" destroyOnClose bodyStyle={{ width: '100%' }} onMaskClick={onClose}>
      <FilterBody key={openSeq} title={title} filters={filters} values={values} defaults={defaults} onClose={onClose} onApply={onApply} />
    </Popup>
  )
}