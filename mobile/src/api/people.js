/**
 * 人员数据（选人用）：全量拉取后在本地搜索
 * GET /admin/sys/user/list（分页，按页拉全量）
 */
import { getFirstLetters } from '@admin/utils/pinyin'
import { getUserList, fetchAllPages } from './common'

// 进程内缓存：同一会话内多处选人只拉一次
let peoplePromise = null

/**
 * 拉取全量人员（含停用，用 status 区分）
 * @returns {Promise<{id:number,name:string,code:string,dept:string,status:number,letters:string}[]>}
 */
export function loadPeople() {
  if (!peoplePromise) {
    peoplePromise = fetchAllPages((p) => getUserList(p))
      .then((list) =>
        list.map((u) => ({
          id: u.id,
          name: u.name,
          code: u.username || '',
          deptId: u.departmentId ?? u.department?.id ?? null,
          dept: u.department?.name || '',
          status: Number(u.status),
          letters: getFirstLetters(u.name || '').toLowerCase()
        }))
      )
      .catch((e) => {
        peoplePromise = null
        throw e
      })
  }
  return peoplePromise
}
