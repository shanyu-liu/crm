/**
 * useClueFilters - 我的线索筛选项与生效筛选值
 * 负责人 / 创建人：超管不限；有下属时只能选本人和下属；既非超管又无下属时不提供这两个筛选
 * 会话里残留的无效负责人 / 创建人（如换账号前选的）从生效值中剔除，回到「不限」
 */
import { useMemo } from 'react'
import { useRequest } from '@/hooks/useRequest'
import { loadPeople } from '@/api/people'
import { getClueCreatorOptions, CLUE_SOURCE_TYPE_OPTIONS, CLUE_CONVERT_STATE_OPTIONS } from '@/api/clue'

// 「状态」：转化状态 + 已作废（作废线索单独查询）
const STATUS_OPTIONS = [...CLUE_CONVERT_STATE_OPTIONS, { label: '已作废', value: 'void' }]

/**
 * @param {object} values 会话里保存的筛选值
 * @param {object} [scopeInfo] useScope 结果（我的编号、下属编号、是否超管）
 * @param {object} [profile] 当前登录人
 * @returns {{filters: object[], effectiveValues: object}}
 */
export function useClueFilters(values, scopeInfo, profile) {
  const { data: creators } = useRequest(() => getClueCreatorOptions().then(({ data }) => data || []).catch(() => []), 'clue-creators')
  const { data: people } = useRequest(() => loadPeople().catch(() => []), 'people')
  const myId = scopeInfo?.myId ?? profile?.id
  const subIds = useMemo(() => scopeInfo?.subordinateIds || [], [scopeInfo?.subordinateIds])
  const isAdmin = !!(scopeInfo?.isAdmin ?? profile?.isAdmin)
  const canPick = isAdmin || subIds.length > 0
  const myName = profile?.name

  // 非超管可选的创建人姓名：本人 + 下属（创建人筛选按姓名查询）；人员未加载完时为 null，暂不剔除
  const teamNames = useMemo(() => {
    if (isAdmin || !people) return null
    const ids = new Set([myId, ...subIds])
    const names = new Set(people.filter((p) => ids.has(p.id)).map((p) => p.name))
    if (myName) names.add(myName)
    return names
  }, [isAdmin, people, myId, subIds, myName])

  const filters = useMemo(() => {
    const personFilter = isAdmin ? undefined : (p) => p.id === myId || subIds.includes(p.id)
    const creatorOptions = (creators || []).filter((n) => isAdmin || teamNames?.has(n)).map((n) => ({ label: n, value: n }))
    return [
      { key: 'status', label: '状态', type: 'select', options: STATUS_OPTIONS },
      ...(canPick ? [{ key: 'ownerIds', label: '负责人', type: 'person', multiple: true, personFilter }] : []),
      { key: 'sourceType', label: '线索来源', type: 'select', options: CLUE_SOURCE_TYPE_OPTIONS },
      // 所在区域：省市路径，只选省命中全省
      { key: 'regionPath', label: '所在区域', type: 'region' },
      { key: 'contactName', label: '联系人姓名', type: 'text' },
      { key: 'contactPhone', label: '联系人电话', type: 'text' },
      { key: 'code', label: '线索编号', type: 'text' },
      ...(canPick ? [{ key: 'creatorName', label: '创建人', type: 'select', picker: true, options: creatorOptions }] : []),
      { key: 'createRange', label: '创建时间', type: 'dateRange' },
      { key: 'followRange', label: '最近跟进时间', type: 'dateRange' }
    ]
  }, [canPick, isAdmin, creators, teamNames, myId, subIds])

  // 剔除后的值同时用于筛选徽标、筛选页草稿与实际查询，三者保持一致
  const effectiveValues = useMemo(() => {
    // 旧会话里的单值 ownerId 与可选范围无关，不论权限数据是否就绪都先丢弃，避免成为隐藏查询条件
    let base = values
    if ('ownerId' in values) {
      base = { ...values }
      delete base.ownerId
    }
    // 权限数据（人员、部门树）未就绪时不剔除，避免误删会话里合法的负责人 / 创建人；服务端仍按数据范围兜底
    if (scopeInfo && !scopeInfo.ready && !isAdmin) return base
    // 负责人多选：逐个剔除不在可选范围内的人员，全部剔除时回到「不限」
    const rawOwners = Array.isArray(base.ownerIds) ? base.ownerIds : []
    const ownerIds = canPick ? rawOwners.filter((id) => isAdmin || id === myId || subIds.includes(id)) : []
    const ownerOk = ownerIds.length === rawOwners.length
    const creatorOk = !base.creatorName || (canPick && (isAdmin || !teamNames || teamNames.has(base.creatorName)))
    if (ownerOk && creatorOk) return base
    return {
      ...base,
      ownerIds: ownerIds.length ? ownerIds : undefined,
      creatorName: creatorOk ? base.creatorName : undefined
    }
  }, [values, scopeInfo, canPick, isAdmin, myId, subIds, teamNames])

  return { filters, effectiveValues }
}
