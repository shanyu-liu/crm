/**
 * 一码一名拆分 · 补定义（organization）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const orgPositionPositionBasic = loc('organization', 'org_position', 'position_basic')
const orgPositionPositionList = loc('organization', 'org_position', 'position_list')
const orgDepartmentDeptList = loc('organization', 'org_department', 'dept_list')
const orgUserUserList = loc('organization', 'org_user', 'user_list')

export const organizationPlacementBackfillFields = [
  bf(84328, orgPositionPositionBasic, 'createTime', '创建时间', 'datetime'),
  bf(84329, orgPositionPositionBasic, 'updateTime', '更新时间', 'datetime'),
  bf(84330, orgPositionPositionList, 'positionName', '岗位名称', 'text', { dataKey: 'name' }),
  bf(84331, orgPositionPositionList, 'positionDescription', '岗位描述', 'textarea', {
    dataKey: 'description'
  }),
  bf(84332, orgPositionPositionList, 'orderNum', '排序', 'number'),
  bf(84333, orgPositionPositionList, 'createTime', '创建时间', 'datetime'),
  bf(84334, orgPositionPositionList, 'updateTime', '更新时间', 'datetime'),
  bf(84335, orgDepartmentDeptList, 'departmentName', '部门名称', 'text', { dataKey: 'name' }),
  bf(84336, orgDepartmentDeptList, 'departmentCode', '部门代码', 'input', { dataKey: 'code' }),
  bf(84337, orgDepartmentDeptList, 'type', '类型', 'text'),
  bf(84338, orgDepartmentDeptList, 'leader', '负责人', 'text'),
  bf(84339, orgDepartmentDeptList, 'orderNum', '排序', 'number'),
  bf(84340, orgDepartmentDeptList, 'createTime', '创建时间', 'datetime'),
  bf(84341, orgDepartmentDeptList, 'updateTime', '更新时间', 'datetime'),
  bf(84342, orgUserUserList, 'userName', '姓名', 'text', { dataKey: 'name' }),
  bf(84343, orgUserUserList, 'userCode', '工号', 'input', { dataKey: 'code' }),
  bf(84344, orgUserUserList, 'username', '账号', 'text'),
  bf(84345, orgUserUserList, 'userDept', '所属部门', 'text', { dataKey: 'department' }),
  bf(84346, orgUserUserList, 'position', '岗位', 'select'),
  bf(84347, orgUserUserList, 'role', '角色', 'text'),
  bf(84348, orgUserUserList, 'userMobile', '手机号', 'phone', { dataKey: 'phone' }),
  bf(84349, orgUserUserList, 'userStatus', '状态', 'select', { dataKey: 'status' }),
  bf(84350, orgUserUserList, 'createTime', '创建时间', 'datetime'),
  bf(84351, orgUserUserList, 'updateTime', '更新时间', 'datetime')
]
