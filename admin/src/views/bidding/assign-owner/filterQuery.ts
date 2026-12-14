// 招投标立项分配页筛选：表单定义、初始值与查询参数组装，列表查询与导出共用（从 index.vue 抽离以控制行数）

/** 立项分配页筛选表单 */
export interface AssignOwnerFilterForm {
  /** 商机编号（模糊匹配） */
  code: string
  /** 商机名称 */
  name: string
  /** 所属客户名称 */
  customerName: string
  /** 立项分配状态：待分配 / 已分配 / 已立项，空为全部 */
  biddingAssignStatus: string
}

/**
 * 立项分配页筛选初始值：页面初始化与重置共用
 * @returns 全部条件为空的筛选表单
 */
export function createAssignOwnerFilterForm(): AssignOwnerFilterForm {
  return { code: '', name: '', customerName: '', biddingAssignStatus: '' }
}

/**
 * 立项分配页查询参数：空值不传
 * @param form 当前筛选表单
 * @returns 不含分页的查询参数
 */
export function buildAssignOwnerQuery(form: AssignOwnerFilterForm) {
  return {
    code: form.code || undefined,
    name: form.name || undefined,
    customerName: form.customerName || undefined,
    biddingAssignStatus: form.biddingAssignStatus || undefined
  }
}
