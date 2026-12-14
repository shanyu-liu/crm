// 人员筛选条件的公共解析：列表筛选按所选人员的人员档案编号精确匹配（D1），不按姓名包含匹配

/**
 * 解析请求参数里的人员档案编号：只接受正整数（路由或查询串传入时可能是字符串），其余按未选处理
 * @param value 请求参数原值
 * @returns 人员档案编号；未选或非法时为 null
 */
export function parsePersonIdParam(value: unknown): number | null {
  if (value == null || value === '') return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

/**
 * 记录上的人员编号是否等于所选人员：缺编号的历史记录不按姓名兜底，一律不命中
 * @param recordId 记录上保存的人员档案编号
 * @param wanted 所选人员的人员档案编号
 * @returns 是否命中
 */
export function samePersonId(recordId: unknown, wanted: number): boolean {
  return recordId != null && recordId !== '' && Number(recordId) === wanted
}
