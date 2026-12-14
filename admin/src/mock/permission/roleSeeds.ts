// @ts-nocheck
/**
 * 角色种子：从 permission.ts 迁出。menuIds 由 ./roleGrants 按授权口径展开，不再手写菜单 id。
 * 导出的是唯一的可变数组实例：角色增删改、删菜单时的级联清理与审计基线都引用它，不能复制一份再改。
 */
import { stampBizCode } from '../bizCode'
import { seedRoleMenuIds } from './roleGrants'

/** 角色列表（status：1=启用 0=停用） */
export const mockRoles = [
  {
    id: 1,
    roleName: '系统管理员',
    label: 'sys_admin',
    remark: '系统技术管理人员，负责系统配置、组织管理与权限管理',
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-01-07 10:00:00'
  },
  {
    id: 2,
    roleName: '省公司管理员',
    label: 'province_admin',
    remark: '省公司级管理人员，可查看全省线索、商机、招投标、合同与客户数据',
    status: 1,
    createTime: '2024-01-02 10:00:00',
    updateTime: '2025-01-06 15:30:00'
  },
  {
    id: 3,
    roleName: '分公司管理员',
    label: 'branch_admin',
    remark: '分公司级管理人员，可查看本分公司业务数据，并分配线索、商机与招投标立项',
    status: 1,
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-01-05 09:20:00'
  },
  {
    id: 4,
    roleName: '区/片公司管理员',
    label: 'district_admin',
    remark: '区/片公司级管理人员，可查看本区/片业务数据，并分配线索、商机与招投标立项',
    status: 0,
    createTime: '2024-01-04 10:00:00',
    updateTime: '2025-01-04 14:10:00'
  },
  {
    id: 5,
    roleName: '库站管理员',
    label: 'station_admin',
    remark: '一线业务管理人员，可跟进本人负责的线索、商机与客户',
    status: 1,
    createTime: '2024-01-05 10:00:00',
    updateTime: '2025-01-03 11:45:00'
  },
  {
    id: 6,
    roleName: '销售主管',
    label: 'sales_manager',
    remark: '销售团队负责人，可查看和管理本团队的客户与商机数据',
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 7,
    roleName: '销售专员',
    label: 'sales_staff',
    remark: '一线销售人员，仅可查看和维护本人负责的客户数据',
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 8,
    roleName: '财务专员',
    label: 'finance_staff',
    remark: '财务核算人员，可查看合同金额及开票相关数据',
    status: 1,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 9,
    roleName: '技术支持',
    label: 'tech_support',
    remark: '技术支持人员，协助处理客户与合同相关的技术问题',
    status: 0,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 10,
    roleName: '只读访客',
    label: 'guest_readonly',
    remark: '临时访客账号，仅可查看工作台首页（已停用）',
    status: 0,
    createTime: '2024-06-01 10:00:00',
    updateTime: '2025-05-01 10:00:00'
  },
  {
    id: 11,
    roleName: '数据分析员',
    label: 'data_analyst',
    remark: '数据分析岗，可查看各业务模块的经营数据',
    status: 1,
    createTime: '2024-06-01 10:00:00',
    updateTime: '2025-05-01 10:00:00'
  }
]

mockRoles.push(
  ...['区域市场主管', '合同审核专员', '投标资料管理员', '经营分析员'].map((name, index) => ({
    ...mockRoles[index],
    id: index + 20,
    roleName: name,
    label: `demo_role_${index + 1}`,
    remark: `${name}业务角色权限`,
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 授权按 roleGrants 的口径展开：授页面时一并授其父目录、隐藏子页与允许的按钮
mockRoles.forEach((role) => {
  role.menuIds = seedRoleMenuIds(role.id)
})

// 业务编号补齐（JS-年月-流水-校验位）：须在补种 push 之后执行，否则新 push 的记录拿不到编号
stampBizCode(mockRoles, 'role')

/** 新增角色的 id 序号：let 跨模块不能重新赋值，改成对象属性递增 */
export const roleIdSeq = { next: 24 }
