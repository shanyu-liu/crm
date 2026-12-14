/**
 * KeyPersonTab - 客户关键人：字段与后台「关键人信息」完全一致（列表列编排 customer/customer_detail/rel_keyperson）
 * 列表：姓名 + 审批状态 / 状态；部门 · 职务层级；电话；点击查看全部字段与审批记录
 * 新增（走审批）、编辑（只改状态直接生效，其余转变更审批）、删除；审批中锁定编辑和删除
 * 表单字段编排 customer/customer_detail/key_person
 */
import { useState } from 'react'
import { ActionSheet, Button, Dialog, DotLoading, Popup, SearchBar, Toast } from 'antd-mobile'
import { InfoCard, RecordRow, FoldList } from '../CustomerCard'
import cardStyles from '../customer.module.css'
import { AddOutline } from 'antd-mobile-icons'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import SheetForm from '@/components/biz/SheetForm'
import StatusTag from '@/components/common/StatusTag'
import DetailSection, { SectionAction } from '@/components/detail/DetailSection'
import DynamicDetail from '@/components/detail/DynamicDetail'
import ApprovalRecords from '@/components/detail/ApprovalRecords'
import { useRequest } from '@/hooks/useRequest'
import { join } from '@/utils/format'
import { getKeyPersonList, addKeyPerson, updateKeyPerson, deleteKeyPerson, keyPersonStatusMap, customerApprovalLabel, isApprovalLocked, getKeyPersonApprovalFlows } from '@/api/customer'

const FORM_LOC = { menu: 'customer', subPage: 'customer_detail', subModule: 'key_person' }
// 详情字段：与后台关键人列表列同一编排，字段、顺序、名称一致
const LIST_LOC = { menu: 'customer', subPage: 'customer_detail', subModule: 'rel_keyperson' }
const APPROVAL_COLOR = { 审批中: 'warning', 变更审批中: 'warning', 已驳回: 'danger' }
const FORM_KEYS = ['name', 'category', 'department', 'title', 'phone', 'attitude', 'personality', 'hobby', 'birthday', 'status']

/** 关键人详情字段的定制展示 */
function renderValue(f, v, p) {
  switch (f.dataKey || f.dictCode) {
    case 'approvalStatus': {
      const a = customerApprovalLabel(p)
      return <StatusTag color={APPROVAL_COLOR[a] || 'success'}>{a}</StatusTag>
    }
    case 'status':
      return <StatusTag color={p.status === 1 ? 'success' : 'default'}>{keyPersonStatusMap[p.status] || '-'}</StatusTag>
    case 'attitude':
      return v ? <StatusTag color={v === '支持' ? 'success' : 'danger'}>{v}</StatusTag> : ''
    case 'deliveryProjectCount':
      return v == null ? '0' : String(v)
    default:
      return undefined
  }
}

/** 新增 / 编辑表单弹层（每次打开重新挂载，初始值一次到位） */
function KeyPersonSheet({ customerId, record, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false)
  // 回填保留原值（不把 null 改成 ''），避免服务端全量比对时把「只改状态」误判为变更
  const form = useDynamicForm(FORM_LOC, { initModel: () => (record ? Object.fromEntries(FORM_KEYS.map((k) => [k, record[k]])) : { status: 1 }) })

  const submit = async () => {
    if (!form.validate()) return
    const model = form.getValues()
    setSubmitting(true)
    try {
      if (record) {
        const { data } = await updateKeyPerson({ ...model, id: record.id })
        Toast.show({ content: data?.pending ? '已提交审批' : '保存成功', icon: 'success' })
      } else {
        await addKeyPerson({ ...model, customerId })
        Toast.show({ content: '已提交新增审批，审批通过后生效', icon: 'success' })
      }
      onDone()
      onClose()
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetForm visible title={record ? '编辑关键人' : '新增关键人'} subtitle={record?.name} dirty={form.dirty} submitting={submitting} submitText={record ? '提交变更' : '提交'} onClose={onClose} onSubmit={submit}>
      <DynamicForm form={form} />
    </SheetForm>
  )
}

export default function KeyPersonTab({ customer, onChanged }) {
  // input 为输入框内容，keyword 为已提交的搜索词（点「搜索」按钮或键盘搜索键时提交）
  const [input, setInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const submitSearch = () => setKeyword(input.trim())
  const [version, setVersion] = useState(0)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const { data, loading } = useRequest(
    () => getKeyPersonList({ customerId: customer.id, name: keyword || undefined }).then(({ data: d }) => d || []).catch(() => []),
    `kp/${customer.id}/${keyword}/${version}`
  )
  const list = data || []
  const refresh = () => {
    setVersion((v) => v + 1)
    onChanged()
  }

  const remove = async (p) => {
    const ok = await Dialog.confirm({ content: `确定删除关键人"${p.name}"吗？删除后将无法恢复` })
    if (!ok) return
    try {
      await deleteKeyPerson(p.id)
      Toast.show({ content: '删除成功', icon: 'success' })
      setViewing(null)
      refresh()
    } catch {
      // 请求层已提示
    }
  }

  // 详情里的「更多」：编辑 / 删除（审批中禁用）
  const more = (p) => {
    const locked = isApprovalLocked(p)
    ActionSheet.show({
      cancelText: '取消',
      actions: [
        { key: 'edit', text: '编辑', disabled: locked, description: locked ? '审批中，暂不能编辑' : undefined, onClick: () => { setViewing(null); setEditing({ record: p }) } },
        { key: 'del', text: '删除', danger: true, disabled: locked, onClick: () => remove(p) }
      ],
      closeOnAction: true
    })
  }

  const tagOf = (p) => {
    const a = customerApprovalLabel(p)
    if (a !== '审批通过') return <StatusTag color={APPROVAL_COLOR[a] || 'default'}>{a}</StatusTag>
    return p.status === 1 ? null : <StatusTag>{keyPersonStatusMap[p.status] || '停用'}</StatusTag>
  }

  return (
    <>
      <InfoCard title="关键人" count={data ? list.length : undefined} action={{ text: <><AddOutline /> 新增</>, onClick: () => setEditing({ record: null }) }}>
        {(list.length > 5 || keyword) && (
          <div className={`${cardStyles.searchWrap} ${cardStyles.searchRow}`} style={{ padding: '0 0 8px' }}>
            <SearchBar
              className={cardStyles.searchInput}
              value={input}
              onChange={setInput}
              placeholder="搜索关键人姓名"
              onSearch={submitSearch}
              onClear={() => { setInput(''); setKeyword('') }}
            />
            <Button size="small" color="primary" onClick={submitSearch}>搜索</Button>
          </div>
        )}
        {loading && !data ? (
          <div style={{ padding: 24, textAlign: 'center' }}><DotLoading /></div>
        ) : (
          <FoldList
            list={list}
            size={10}
            empty={keyword ? '没有匹配的关键人' : '暂无关键人'}
            render={(p) => (
              <RecordRow
                key={p.id}
                title={p.name}
                tag={tagOf(p)}
                desc={join(p.department, p.title, p.category, p.phone)}
                onClick={() => setViewing(p)}
              />
            )}
          />
        )}
      </InfoCard>

      {editing && <KeyPersonSheet customerId={customer.id} record={editing.record} onClose={() => setEditing(null)} onDone={refresh} />}

      <Popup visible={!!viewing} onMaskClick={() => setViewing(null)} destroyOnClose bodyStyle={{ borderRadius: '16px 16px 0 0', maxHeight: '86vh', overflowY: 'auto', background: 'var(--bg-page)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {viewing && (
          <>
            <DetailSection
              title={viewing.name}
              extra={
                <span style={{ display: 'flex', gap: 4 }}>
                  <SectionAction onClick={() => more(viewing)}>更多</SectionAction>
                </span>
              }
            >
              <DynamicDetail loc={LIST_LOC} entity={viewing} renderValue={(f, v) => renderValue(f, v, viewing)} hiddenCodes={['name']} />
            </DetailSection>
            <ApprovalRecords entityType="customer" entityId={customer.id} title="审批记录" filter={(flows) => getKeyPersonApprovalFlows(flows, viewing.id)} />
            <div style={{ height: 16 }} />
          </>
        )}
      </Popup>
    </>
  )
}
