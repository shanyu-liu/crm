/**
 * 商机新增与线索转商机填写表单共用的隐藏字段。
 * 关联招标由招投标流程反写，行业线不属于商机录入项（新增、编辑、详情都不出现），负责人所属部门在负责人只读区展示。
 */
export const OPPORTUNITY_ENTRY_HIDDEN_CODES = [
  'relatedTenderUrl',
  'industryLine',
  'ownerDeptName'
] as const

/** 负责人只读信息区的展示顺序，部门紧跟负责人。 */
export const OPPORTUNITY_OWNER_SUMMARY_CODES = ['ownerName', 'ownerDeptName', 'ownerCode'] as const
