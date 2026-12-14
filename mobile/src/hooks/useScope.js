/**
 * useScope - 当前登录人的数据范围角色
 * - isManager：超级管理员，或有下属（是某个部门链上的负责人）→ 可看「下属的」、可做分配
 * - subordinateIds：下属人员编号（「下属的」筛选用，前端按负责人过滤）
 * 下属口径与后台数据范围一致：部门负责人管辖本部门及所有下级部门的人员（admin isUserSubordinateMock）
 */
import { useMemo } from 'react'
import { useUser } from '@/store/userContext'
import { useRequest } from './useRequest'
import { loadPeople } from '@/api/people'
import { getCustomerDeptTree } from '@/api/common'

/** 展平部门树 */
function flatten(nodes, out = []) {
  for (const n of nodes || []) {
    out.push(n)
    if (n.children?.length) flatten(n.children, out)
  }
  return out
}

/** 按姓名取唯一人员编号：部门负责人只记了姓名，重名或查无此人返回 null，不猜人（口径同 admin uniqueUserIdByName） */
function uniquePersonIdByName(people, name) {
  if (!name) return null
  const hits = people.filter((p) => p.name === name)
  return hits.length === 1 ? hits[0].id : null
}

/**
 * 找出由当前登录人负责的部门及其全部下级部门编号
 * 负责人只按人员档案编号认人：负责人姓名在档案中唯一才换成编号比对，重名、查无此人或 myId 为空一律不算本人
 */
function managedDeptIds(tree, people, myId) {
  const ids = new Set()
  if (myId == null) return ids
  const walk = (nodes, inside) => {
    for (const n of nodes || []) {
      const leaderId = uniquePersonIdByName(people, n.leader)
      const mine = inside || (leaderId != null && Number(leaderId) === Number(myId))
      if (mine) ids.add(n.id)
      walk(n.children, mine)
    }
  }
  walk(tree, false)
  return ids
}

export function useScope() {
  const { profile } = useUser()
  const people = useRequest(() => loadPeople().catch(() => []), 'people')
  const dept = useRequest(() => getCustomerDeptTree().then(({ data }) => data || []).catch(() => []), 'dept-tree')

  return useMemo(() => {
    const isAdmin = !!profile?.isAdmin
    const myId = profile?.id ?? null
    const tree = dept.data || []
    const depts = managedDeptIds(tree, people.data || [], myId)
    const subordinateIds = (people.data || [])
      .filter((p) => p.id !== myId && p.deptId != null && depts.has(p.deptId))
      .map((p) => p.id)
    return {
      ready: !!people.data && !!dept.data,
      isAdmin,
      myId,
      subordinateIds,
      isManager: isAdmin || subordinateIds.length > 0,
      deptCount: flatten(tree).length
    }
  }, [profile, people.data, dept.data])
}
