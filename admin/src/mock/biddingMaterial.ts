// @ts-nocheck
/**
 * 标书材料库 Mock 数据（知识库式）
 * - 材料按分类树归档，全员可上传，上传后进入审核队列，审核通过才进入正式库
 * - 正式库材料全员可直接预览/下载，不设借阅；删除为软删除进回收站（回收站操作由角色按钮权限控制）
 * - 本文件同时承载资质证照借阅（申请→审批→借出），借阅仅限制下载，预览不受限
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, getAuditOperator, SYSTEM_OPERATOR } from './auditLog'
import type { AuditFieldChange } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { EXTRA_MATERIALS } from './biddingMaterial.seed'
// 证照借阅：仅在函数体内读取 mockCreditLicenses（模块顶层不访问），双向 import 不触发 TDZ
import { mockCreditLicenses } from './enterpriseCredit'
import { nowDateTime } from '@/utils/dataprocess/format'
import { bindPlanReminder } from './planReminder'
import { relativeDateTime } from './reminder'
// 登录人统一入口：函数体内调用，模块顶层不求值
import { currentUser as loginUser, isSuperAdmin } from './currentUser'
// 组织上下级判定：函数体内调用，模块顶层不求值
import {
  backfillPersonIdsByUniqueName,
  backfillHandlerIdsByUniqueName,
  getUserRoleIdsMock,
  isUserSubordinateMock,
  uniqueUserIdByName
} from './organization'
import { hasRoleButtonPermissionMock } from './permission'
import { canAccessUserData } from './dataScope'

/**
 * 当前登录人（每次调用实时取，不缓存）：id 是人员档案编号，超管有全量权限，其余按角色按钮权限判定
 * id 与 name 成对写入上传人/申请人，借阅权限按 id 匹配
 */
function viewer() {
  const u = loginUser()
  return {
    id: u.id,
    name: u.name,
    isAdmin: isSuperAdmin(),
    canAudit:
      isSuperAdmin() ||
      hasRoleButtonPermissionMock(getUserRoleIdsMock(u.id), 'bidding:material:audit'),
    canRecycle:
      isSuperAdmin() ||
      hasRoleButtonPermissionMock(getUserRoleIdsMock(u.id), 'bidding:material:recycle'),
    canBorrowApprove:
      isSuperAdmin() ||
      hasRoleButtonPermissionMock(getUserRoleIdsMock(u.id), 'bidding:credit:borrow-approve')
  }
}

/** 文本搜索统一口径：去首尾空格、忽略大小写；关键词为空视为不过滤 */
function textHit(value, keyword) {
  const kw = String(keyword ?? '')
    .trim()
    .toLowerCase()
  if (!kw) return true
  return String(value ?? '')
    .toLowerCase()
    .includes(kw)
}

/** 列表排序：按上传时间倒序（新上传排在最前），不依赖种子数组顺序 */
const byUploadTimeDesc = (a, b) => String(b.uploadTime || '').localeCompare(a.uploadTime || '')

// 审核状态枚举
const AUDIT_PENDING = '待审核'
const AUDIT_APPROVED = '已通过'
const AUDIT_REJECTED = '已驳回'

// 借阅状态枚举
const BORROW_PENDING = '待审批'
const BORROW_APPROVED = '已借出'
const BORROW_REJECTED = '已驳回'
// 借阅对象类型：仅资质证照可借阅（标书材料库不设借阅，全员直接预览/下载）
const BORROW_TARGET_LICENSE = 'license'
const BORROW_TARGET_LICENSE_NAME = '资质证照'

// 分类树（两级：parentId 为 null 是一级分类）
// creator/createTime 是系统初始化预置分类的建档信息，供操作日志基线派生「谁在何时创建」
const mockCategories = [
  {
    id: 1,
    name: '企业资信',
    parentId: null,
    creator: '超级管理员',
    createTime: '2026-05-06 09:00:00'
  },
  {
    id: 2,
    name: '技术资料',
    parentId: null,
    creator: '超级管理员',
    createTime: '2026-05-06 09:05:00'
  },
  {
    id: 3,
    name: '业绩资料',
    parentId: null,
    creator: '超级管理员',
    createTime: '2026-05-06 09:10:00'
  },
  {
    id: 4,
    name: '人员资料',
    parentId: null,
    creator: '超级管理员',
    createTime: '2026-05-06 09:15:00'
  },
  { id: 5, name: '资质证书', parentId: 1, creator: '李娜', createTime: '2026-05-08 14:20:00' },
  { id: 6, name: '财务报表', parentId: 1, creator: '李娜', createTime: '2026-05-08 14:35:00' }
]
let nextCategoryId = 7

// 分页工具（本文件私有，与其他 mock 保持一致的返回结构）
function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// 材料数据（categoryId 关联分类，auditStatus 审核状态，deleted 软删除标记）
const mockMaterials = [
  {
    id: 1,
    categoryId: 1,
    materialName: '企业营业执照及资质证书',
    attachments: [
      { fileName: '营业执照.pdf', fileFormat: 'PDF', fileSize: 512 },
      { fileName: 'ISO9001质量管理体系认证.pdf', fileFormat: 'PDF', fileSize: 512 }
    ],
    description: '三证合一及ISO认证',
    uploader: '超级管理员',
    uploadTime: '2026-06-17 09:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-17 10:00:00',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 2,
    categoryId: 3,
    materialName: '智能巡检类似项目业绩',
    attachments: [{ fileName: '智能巡检项目合同汇编.docx', fileFormat: 'DOCX', fileSize: 512 }],
    description: '近三年同类项目合同',
    uploader: '张伟',
    uploadTime: '2026-06-18 10:30:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-18 14:00:00',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 3,
    categoryId: 4,
    materialName: '项目负责人及技术人员证书',
    attachments: [
      { fileName: '项目经理证书.pdf', fileFormat: 'PDF', fileSize: 320 },
      { fileName: '高级工程师职称证.pdf', fileFormat: 'PDF', fileSize: 200 },
      { fileName: '信息系统项目管理师证书.pdf', fileFormat: 'PDF', fileSize: 160 }
    ],
    description: '项目经理及工程师职称证书',
    uploader: '李娜',
    uploadTime: '2026-06-19 09:30:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-19 11:00:00',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 4,
    categoryId: 2,
    materialName: '智能巡检技术方案说明书',
    attachments: [
      { fileName: '智能巡检技术方案.docx', fileFormat: 'DOCX', fileSize: 1120 },
      { fileName: '系统架构设计图.png', fileFormat: 'PNG', fileSize: 440 }
    ],
    description: '含系统架构与算法设计',
    uploader: '张伟',
    uploadTime: '2026-06-20 14:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-21 09:00:00',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 5,
    categoryId: 5,
    materialName: 'CMMI5及信息安全认证证书',
    attachments: [
      { fileName: 'CMMI5评估证书.pdf', fileFormat: 'PDF', fileSize: 620 },
      { fileName: 'ISO27001信息安全认证.pdf', fileFormat: 'PDF', fileSize: 500 }
    ],
    description: '含CMMI及信息安全管理体系认证',
    uploader: '李娜',
    uploadTime: '2026-06-22 10:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-22 15:00:00',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 6,
    categoryId: 6,
    materialName: '近三年财务审计报告',
    attachments: [
      { fileName: '2023年度审计报告.pdf', fileFormat: 'PDF', fileSize: 720 },
      { fileName: '2024年度审计报告.pdf', fileFormat: 'PDF', fileSize: 680 },
      { fileName: '2025年度审计报告.pdf', fileFormat: 'PDF', fileSize: 648 }
    ],
    description: '经会计师事务所审计的年度财报',
    uploader: '王强',
    uploadTime: '2026-06-24 09:00:00',
    auditStatus: AUDIT_PENDING,
    auditor: '',
    auditTime: '',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 7,
    categoryId: 2,
    materialName: '调度自动化技术响应文件',
    attachments: [{ fileName: '调度系统技术偏离表.docx', fileFormat: 'DOCX', fileSize: 1780 }],
    description: '调度系统技术偏离表',
    uploader: '张伟',
    uploadTime: '2026-07-01 10:00:00',
    auditStatus: AUDIT_PENDING,
    auditor: '',
    auditTime: '',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 8,
    categoryId: 3,
    materialName: '电力调度系统项目业绩',
    attachments: [{ fileName: '省级电网调度系统合同.pdf', fileFormat: 'PDF', fileSize: 920 }],
    description: '省级电网调度系统合同',
    uploader: '王强',
    uploadTime: '2026-07-02 11:00:00',
    auditStatus: AUDIT_REJECTED,
    auditor: '超级管理员',
    auditTime: '2026-07-02 16:00:00',
    auditRemark: '合同扫描件不清晰，请重新上传',
    deleted: false,
    deleteTime: ''
  },
  {
    id: 9,
    categoryId: 4,
    materialName: '核心团队人员简历汇编',
    attachments: [{ fileName: '项目团队人员配置表.docx', fileFormat: 'DOCX', fileSize: 430 }],
    description: '项目团队人员配置表',
    uploader: '李娜',
    uploadTime: '2026-06-25 15:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-26 09:00:00',
    auditRemark: '',
    deleted: true,
    deleter: '李娜',
    deleteTime: '2026-07-10 09:00:00'
  },
  {
    id: 10,
    categoryId: 1,
    materialName: '过期企业资质旧版',
    attachments: [{ fileName: '旧版企业资质证书.pdf', fileFormat: 'PDF', fileSize: 760 }],
    description: '已被新版替换的旧资质文件',
    uploader: '超级管理员',
    uploadTime: '2026-05-10 09:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-05-10 10:00:00',
    auditRemark: '',
    deleted: true,
    deleter: '超级管理员',
    deleteTime: '2026-07-11 14:00:00'
  }
]

// 演示数据补全：扩充种子见 biddingMaterial.seed.ts；历史审核记录使用系统预置审核人
EXTRA_MATERIALS.forEach((seed, i) => {
  const { categoryId, name, description, uploader, auditStatus } = seed
  const [fileName, fileFormat, fileSize] = seed.file
  const day = String(3 + i).padStart(2, '0')
  const reviewed = auditStatus !== AUDIT_PENDING
  mockMaterials.push({
    id: 11 + i,
    categoryId,
    materialName: name,
    attachments: [{ fileName, fileFormat, fileSize }],
    description,
    uploader,
    // 只在姓名唯一时补编号：重名取首个会把材料归到同名的另一个人
    uploaderId: uniqueUserIdByName(uploader),
    uploadTime: `2026-07-${day} 10:00:00`,
    auditStatus,
    auditor: reviewed ? '超级管理员' : '',
    auditTime: reviewed ? `2026-07-${day} 16:00:00` : '',
    auditRemark: auditStatus === AUDIT_REJECTED ? '缺少盖章页，请补充后重新上传' : '',
    deleted: false,
    deleteTime: ''
  })
})
const MATERIAL_CATEGORY_IDS = [1, 2, 3, 4, 5, 6]
const MATERIAL_AUDIT_STATES = [AUDIT_APPROVED, AUDIT_PENDING, AUDIT_REJECTED]
for (let index = 0; index < 180; index++) {
  const auditStatus = MATERIAL_AUDIT_STATES[Math.floor(index / 60)]
  const categoryId = MATERIAL_CATEGORY_IDS[index % MATERIAL_CATEGORY_IDS.length]
  const day = String((index % 28) + 1).padStart(2, '0')
  const reviewed = auditStatus !== AUDIT_PENDING
  const uploader = ['超级管理员', '张伟', '李娜', '王强'][index % 4]
  mockMaterials.push({
    id: 100 + index,
    categoryId,
    materialName: `${mockCategories.find((category) => category.id === categoryId)?.name}演示材料${index + 1}`,
    attachments: [
      {
        fileName: `业务材料${index + 1}.${index % 2 ? 'pdf' : 'docx'}`,
        fileFormat: index % 2 ? 'PDF' : 'DOCX',
        fileSize: 256 + index * 13
      }
    ],
    description: `用于演示${mockCategories.find((category) => category.id === categoryId)?.name}的完整材料档案，包含用途、上传及审核信息。`,
    uploader,
    uploaderId: uniqueUserIdByName(uploader),
    uploadTime: `2026-09-${day} 10:00:00`,
    auditStatus,
    auditor: reviewed ? '超级管理员' : '',
    auditTime: reviewed ? `2026-09-${day} 16:00:00` : '',
    auditRemark: auditStatus === AUDIT_REJECTED ? '材料信息完整，演示驳回后补正场景。' : '',
    deleted: false,
    deleteTime: ''
  })
}
// 手写种子只记了上传人姓名：加载期按唯一姓名回填上传人编号，撤回审核只按编号认人（重名或无档案保持 null）
backfillPersonIdsByUniqueName(mockMaterials, [['uploaderId', 'uploader']])
// 审核人同理按唯一姓名补编号（只补已审核的），「我已审批」只按编号认人
backfillHandlerIdsByUniqueName(
  mockMaterials.filter((m) => m.auditor),
  'auditorId',
  'auditor'
)
// 业务编号补齐（CL-年月-流水-校验位）：材料无 createTime，年月取自 uploadTime
stampBizCode(mockMaterials, 'material', { timeField: 'uploadTime', codeField: 'materialCode' })
// 种子审核结果快照：操作日志基线的 derive 只反映种子初始事实，运行时撤回、重新提交、审核由 recordAudit 记录，
// 否则重新提交后派生的驳回记录会消失、再审核通过又与运行时日志重复
mockMaterials.forEach((m) => {
  m.seedAuditStatus = m.auditStatus
  m.seedAuditor = m.auditor
})

// 自增起点取现有最大 id 之后：补全种子占到 21，写死 20 会撞号
let nextMaterialId = Math.max(0, ...mockMaterials.map((m) => m.id)) + 1
// 借阅记录：仅资质证照借阅（materialId 存证照 id、licenseName/licenseNo 与证照字段同编码，存申请时证照名称快照与证照编号）
const mockBorrows = [
  {
    id: 6,
    targetType: BORROW_TARGET_LICENSE,
    materialId: 1,
    licenseName: '建筑工程施工总承包一级',
    applicant: '王强',
    applicantId: 209,
    purpose: '华能山东火电运维项目资格预审',
    startDate: '2026-08-03',
    endDate: '2026-08-08',
    applyTime: '2026-08-02 09:20:00',
    status: BORROW_APPROVED,
    approver: '超级管理员',
    approveTime: '2026-08-02 10:00:00',
    approveRemark: ''
  },
  {
    id: 7,
    targetType: BORROW_TARGET_LICENSE,
    materialId: 2,
    licenseName: '营业执照',
    applicant: '张伟',
    applicantId: 205,
    purpose: '国网四川运检外包项目商务卷',
    startDate: '2026-08-10',
    endDate: '2026-08-15',
    applyTime: '2026-08-09 15:40:00',
    status: BORROW_PENDING,
    approver: '',
    approveTime: '',
    approveRemark: ''
  },
  // 驳回样本：借阅记录三种状态都有
  {
    id: 8,
    targetType: BORROW_TARGET_LICENSE,
    materialId: 3,
    licenseName: '建筑施工企业安全生产许可证',
    applicant: '李娜',
    applicantId: 207,
    purpose: '华能山东火电运维项目资信审查',
    startDate: '2026-07-24',
    endDate: '2026-07-30',
    applyTime: '2026-07-23 14:00:00',
    status: BORROW_REJECTED,
    approver: '超级管理员',
    approveTime: '2026-07-23 17:00:00',
    approveRemark: '借阅用途与证照无关，请重新说明'
  }
]
for (let index = 0; index < 7; index += 1) {
  const id = 10 + index
  const license = mockCreditLicenses[index % mockCreditLicenses.length]
  // 申请人须是档案里唯一的姓名：撤回、我发起的只按编号认人（借阅不挂业务负责人，申请人即数据归属）
  const applicant = ['陈杰', '王建国', '赵丽华', '李慧敏', '张伟', '王强', '李娜'][index]
  const status = [BORROW_PENDING, BORROW_APPROVED, BORROW_REJECTED, '已撤回'][index % 4]
  mockBorrows.push({
    id,
    targetType: BORROW_TARGET_LICENSE,
    materialId: license.id,
    licenseName: license.licenseName,
    applicant,
    applicantId: uniqueUserIdByName(applicant),
    purpose: `${license.licenseName}用于重点客户投标资格审查及商务文件编制（借阅申请${id}）`,
    startDate: `2026-12-${String(1 + index).padStart(2, '0')}`,
    endDate: `2026-12-${String(6 + index).padStart(2, '0')}`,
    applyTime: `2026-11-${String(10 + index).padStart(2, '0')} 09:30:00`,
    status,
    approver: status === BORROW_PENDING ? '' : '超级管理员',
    approveTime:
      status === BORROW_PENDING ? '' : `2026-11-${String(10 + index).padStart(2, '0')} 15:20:00`,
    approveRemark:
      status === BORROW_REJECTED
        ? '请补充对应投标项目及授权使用范围'
        : status === '已撤回'
          ? '申请人更新材料后重新提交'
          : ''
  })
}
for (let index = 0; index < 7; index += 1) {
  const id = 17 + index
  const license = mockCreditLicenses[index % mockCreditLicenses.length]
  // 申请人须是档案里唯一的姓名：撤回、我发起的只按编号认人
  const applicant = ['李娜', '王强', '张伟', '陈杰', '王建国', '赵丽华', '李慧敏'][index]
  mockBorrows.push({
    id,
    targetType: BORROW_TARGET_LICENSE,
    materialId: license.id,
    licenseName: license.licenseName,
    applicant,
    applicantId: uniqueUserIdByName(applicant),
    purpose: `${license.licenseName}用于重点客户投标资信审查及投标文件编制（演示借阅申请${id}）`,
    startDate: `2026-12-${String(10 + index).padStart(2, '0')}`,
    endDate: `2026-12-${String(17 + index).padStart(2, '0')}`,
    applyTime: `2026-11-${String(3 + index).padStart(2, '0')} 10:30:00`,
    status: BORROW_PENDING,
    approver: '',
    approveTime: '',
    approveRemark: ''
  })
}
/** 借阅到期提醒天数：含截止当天共 N 天（截止日前 2 天起至截止日），过了截止日下载权限自动失效，不再提醒 */
const BORROW_REMIND_DAYS = 3

// 选用不同证照，使用截止日覆盖现有借阅提醒窗口。
const BORROW_REMINDER_SEED_LICENSE_IDS = [2, 1, 3, 4, 5, 6, 7, 8, 9, 11]
BORROW_REMINDER_SEED_LICENSE_IDS.forEach((licenseId, index) => {
  const license = mockCreditLicenses.find((item) => item.id === licenseId)
  mockBorrows.push({
    id: index === 0 ? 9 : 23 + index,
    targetType: BORROW_TARGET_LICENSE,
    materialId: license.id,
    licenseName: license.licenseName,
    applicant: '超级管理员',
    applicantId: 1,
    purpose: index === 0 ? '南京地铁5号线综合监控项目资信卷' : `${license.licenseName}投标资信审查`,
    startDate: relativeDateTime(-1).slice(0, 10),
    endDate: relativeDateTime(index % BORROW_REMIND_DAYS).slice(0, 10),
    applyTime: `${relativeDateTime(-2, '10:00')}:00`,
    status: BORROW_APPROVED,
    approver: '超级管理员',
    approveTime: `${relativeDateTime(-2, '11:00')}:00`,
    approveRemark: ''
  })
})
let nextBorrowId = Math.max(...mockBorrows.map((borrow) => borrow.id)) + 1
// 借阅审批人只记了姓名：按唯一姓名补处理人编号（只补已处理的），「我已审批」只按编号认人
backfillHandlerIdsByUniqueName(
  mockBorrows.filter((b) => b.approver),
  'handlerId',
  'approver'
)

// 借阅到期提醒：已借出且临近使用截止日期的证照借阅，派给申请人，截止当天 23:59
bindPlanReminder({
  sourceType: 'licenseBorrow',
  records: () => mockBorrows,
  spec: (b) => {
    if (b.status !== BORROW_APPROVED || !b.endDate) return null
    const today = todayDateStr()
    const remindFrom = new Date(`${b.endDate}T00:00:00`)
    // 窗口含截止当天，起点为截止日前 N-1 天
    remindFrom.setDate(remindFrom.getDate() - (BORROW_REMIND_DAYS - 1))
    const pad = (n) => String(n).padStart(2, '0')
    const fromKey = `${remindFrom.getFullYear()}-${pad(remindFrom.getMonth() + 1)}-${pad(remindFrom.getDate())}`
    // 起止日期均为 YYYY-MM-DD，可直接按字符串比较
    // 借阅期未开始（审批提前通过）时还不能下载，不提醒「将到期」
    if ((b.startDate && today < b.startDate) || today < fromKey || today > b.endDate) return null
    return {
      deadline: `${b.endDate} 23:59`,
      assigneeId: b.applicantId ?? null,
      assigneeName: b.applicant,
      content: `证照「${b.licenseName}」借阅将于 ${b.endDate} 到期，到期后不能再下载`,
      project: b.purpose || b.licenseName,
      // 证照借阅已移到企业资信库
      path: '/bidding/credit',
      targetId: b.materialId
    }
  }
})

// 注册标书材料审计字段中文名（材料库按材料维度查看操作日志）
registerEntityFields('biddingMaterial', {
  materialName: '材料名称',
  categoryId: '所属分类',
  fileFormat: '文件格式',
  fileSize: '文件大小(KB)',
  description: '材料说明',
  auditStatus: '审核状态',
  uploader: '上传人',
  uploadTime: '上传时间',
  auditor: '审核人',
  auditTime: '审核时间',
  auditRemark: '审核意见'
})

// 借阅申请/审批日志的前后值字段（借阅记录挂在证照日志下，键名加 borrow 前缀，
// 避免与证照自身同名键如 status、applicant 串标签）。标签同借阅弹窗/借阅审批页
const BORROW_FIELD_LABELS = {
  borrowApplicant: '借阅申请人',
  borrowPurpose: '借阅用途',
  borrowStartDate: '使用开始日期',
  borrowEndDate: '使用结束日期',
  borrowStatus: '借阅状态',
  borrowApprover: '借阅审批人',
  borrowApproveRemark: '借阅审批意见'
}
registerEntityFields('creditLicense', BORROW_FIELD_LABELS)

/** 借阅记录日志视图：键名换成 borrow* 前缀，返回新对象不回写 */
function borrowLogView(b) {
  return {
    borrowApplicant: b.applicant,
    borrowPurpose: b.purpose,
    borrowStartDate: b.startDate,
    borrowEndDate: b.endDate,
    borrowStatus: b.status,
    borrowApprover: b.approver,
    borrowApproveRemark: b.approveRemark
  }
}

// 注册材料分类审计字段中文名（分类增删改按分类维度留档）
registerEntityFields('biddingMaterialCategory', {
  name: '分类名称',
  parentId: '上级分类'
})

/** 按 id 取分类名（找不到返回空串） */
function categoryName(id) {
  return mockCategories.find((c) => c.id === id)?.name || ''
}

/** 收集某分类及其所有子分类 id（用于按一级分类筛选时含子级） */
function collectCategoryIds(id) {
  const ids = [Number(id)]
  mockCategories.forEach((c) => {
    if (c.parentId === Number(id)) ids.push(c.id)
  })
  return ids
}

/** 由附件清单派生格式汇总与总大小（供列表/导出的扁平字段展示） */
function deriveFileMeta(attachments) {
  const list = Array.isArray(attachments) ? attachments : []
  const formats = [...new Set(list.map((a) => a.fileFormat).filter(Boolean))]
  const totalSize = list.reduce((sum, a) => sum + (Number(a.fileSize) || 0), 0)
  return { fileFormat: formats.join('、'), fileSize: totalSize }
}

/** 给材料补充展示用分类名，并由附件派生格式/大小汇总字段 */
function withCategoryName(m) {
  return { ...m, categoryName: categoryName(m.categoryId), ...deriveFileMeta(m.attachments) }
}

/** 本地日期 YYYY-MM-DD（与借阅起止日期同格式，可直接按字符串比较） */
function todayDateStr() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * 判断用户能否下载某证照：管理员豁免；其余须有本人「已借出」且今天落在起止日期内（含两端）的借阅记录
 *
 * 预览不受此限（借阅前可先预览）。「本人」按人员编号匹配（同名人员互不放行）；无档案编号的用户没有可匹配的借阅记录。
 * user/today 可注入，供探针覆盖非管理员与日期边界分支
 */
export function canAccessLicense(licenseId, user = viewer(), today = todayDateStr()) {
  if (user.isAdmin) return true
  if (user.id === null || user.id === undefined) return false
  return mockBorrows.some(
    (b) =>
      b.materialId === licenseId &&
      b.applicantId != null &&
      Number(b.applicantId) === Number(user.id) &&
      b.status === BORROW_APPROVED &&
      b.startDate <= today &&
      today <= b.endDate
  )
}

// ==================== 当前用户 ====================

/** 获取当前登录用户信息与角色按钮权限，页面据此控制操作入口 */
export function getMaterialCurrentUserMock() {
  return viewer()
}

// ==================== 分类 ====================

/** 分类列表（平铺，前端自行组树） */
export function getCategoryListMock() {
  return mockCategories.map((c) => ({ ...c }))
}

/**
 * 分类名称校验（与页面同口径）：必填、去首尾空格、不超过 50 个字，同一上级下不重名
 * @param exceptId 编辑时排除自身
 * @returns 去空格后的名称
 */
function assertCategoryName(name, parentId, exceptId) {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) throw new Error('分类名称不能为空')
  if (trimmed.length > 50) throw new Error('分类名称不能超过 50 个字')
  const dup = mockCategories.some(
    (c) => c.id !== exceptId && (c.parentId ?? null) === (parentId ?? null) && c.name === trimmed
  )
  if (dup) throw new Error(`同级已存在名为「${trimmed}」的分类`)
  return trimmed
}

/** 新增分类（最多两级：上级必须是存在的一级分类） */
export function addCategoryMock(data) {
  const rawParent = data?.parentId
  const parentId =
    rawParent === null || rawParent === undefined || rawParent === '' ? null : Number(rawParent)
  if (parentId !== null) {
    const parent = mockCategories.find((c) => c.id === parentId)
    if (!parent) throw new Error('上级分类不存在')
    if (parent.parentId !== null && parent.parentId !== undefined)
      throw new Error('分类最多两级，不能在二级分类下新增')
  }
  const name = assertCategoryName(data?.name, parentId)
  const cat = {
    id: nextCategoryId++,
    name,
    parentId,
    creator: getAuditOperator(),
    createTime: nowDateTime()
  }
  mockCategories.push(cat)
  recordAudit({
    entityType: 'biddingMaterialCategory',
    entityId: cat.id,
    entityName: cat.name,
    action: 'create',
    summary: `新增材料分类「${cat.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: cat
  })
  return cat
}

/** 重命名分类 */
export function updateCategoryMock(id, data) {
  const cat = mockCategories.find((c) => c.id === Number(id))
  if (!cat) throw new Error('分类不存在')
  const before = { ...cat }
  if (data?.name !== undefined) cat.name = assertCategoryName(data.name, cat.parentId, cat.id)
  recordAudit({
    entityType: 'biddingMaterialCategory',
    entityId: cat.id,
    entityName: cat.name,
    action: 'update',
    summary:
      before.name === cat.name
        ? '保存（内容无变化）'
        : `重命名材料分类「${before.name}」为「${cat.name}」`,
    before,
    after: cat
  })
  return { ...cat }
}

/** 删除分类（分类下有材料或存在子分类时禁止删除） */
export function deleteCategoryMock(id) {
  const cid = Number(id)
  const hasChild = mockCategories.some((c) => c.parentId === cid)
  if (hasChild) throw new Error('该分类下存在子分类，无法删除')
  const hasMaterial = mockMaterials.some((m) => !m.deleted && m.categoryId === cid)
  if (hasMaterial) throw new Error('该分类下存在材料，无法删除')
  const index = mockCategories.findIndex((c) => c.id === cid)
  if (index === -1) throw new Error('分类不存在')
  const removed = mockCategories[index]
  mockCategories.splice(index, 1)
  recordAudit({
    entityType: 'biddingMaterialCategory',
    entityId: removed.id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除材料分类「${removed.name}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 材料 ====================

/** 知识库列表（仅已通过、未删除；按分类可含子级筛选） */
export function getMaterialListMock(params = {}) {
  const { categoryId, name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter((m) => !m.deleted && m.auditStatus === AUDIT_APPROVED)
  if (categoryId) {
    const ids = collectCategoryIds(categoryId)
    list = list.filter((m) => ids.includes(m.categoryId))
  }
  // 关键词同时匹配材料编号、材料名称与材料说明（去首尾空格、忽略大小写）
  if (String(name ?? '').trim())
    list = list.filter(
      (m) =>
        matchBizCode(m.materialCode, name) ||
        textHit(m.materialName, name) ||
        textHit(m.description, name)
    )
  list.sort(byUploadTimeDesc)
  return paginate(list.map(withCategoryName), page, pageSize)
}

/**
 * 材料元信息校验（与上传弹窗同口径）：名称必填 ≤100 字、所属分类必须存在、说明 ≤500 字
 * @returns 规整后的 { materialName, categoryId, description }
 */
function assertMaterialMeta(name, categoryId, description) {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) throw new Error('请输入材料名称')
  if (trimmed.length > 100) throw new Error('材料名称不能超过 100 个字')
  const cid = Number(categoryId)
  if (!mockCategories.some((c) => c.id === cid)) throw new Error('请选择有效的所属分类')
  const desc = String(description ?? '')
  if (desc.length > 500) throw new Error('材料说明不能超过 500 个字')
  return { materialName: trimmed, categoryId: cid, description: desc }
}

/** 上传材料（全员可上传，落库即「待审核」，等待管理员审核后进入正式库） */
export function uploadMaterialMock(data) {
  const attachments = Array.isArray(data?.attachments) ? data.attachments : []
  const meta = assertMaterialMeta(data?.materialName, data?.categoryId, data?.description)
  // 服务端兜底：与客户端必填规则对齐，空附件直接拒绝，避免落库后派生出空格式/零大小脏数据
  if (!attachments.length) throw new Error('请至少上传一个文件')
  const materialId = nextMaterialId++
  const uploadedAt = nowDateTime()
  const newMaterial = {
    id: materialId,
    materialCode: nextBizCode('material', materialId, uploadedAt),
    categoryId: meta.categoryId,
    materialName: meta.materialName,
    attachments,
    description: meta.description,
    uploader: loginUser().name,
    uploaderId: loginUser().id,
    uploadTime: uploadedAt,
    auditStatus: AUDIT_PENDING,
    auditor: '',
    auditTime: '',
    auditRemark: '',
    deleted: false,
    deleteTime: ''
  }
  mockMaterials.unshift(newMaterial)
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: newMaterial.id,
    entityName: newMaterial.materialName,
    action: 'create',
    summary: `上传标书材料「${newMaterial.materialName}」，等待审核`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newMaterial
  })
  return withCategoryName(newMaterial)
}

/** 上传审核记录（待审核、已通过、已驳回、已撤回，未删除；已驳回、已撤回的可删除进回收站） */
export function getAuditListMock(params = {}) {
  const { auditStatus, name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter((m) => !m.deleted)
  if (auditStatus) list = list.filter((m) => m.auditStatus === auditStatus)
  if (String(name ?? '').trim()) list = list.filter((m) => textHit(m.materialName, name))
  list.sort(byUploadTimeDesc)
  return paginate(list.map(withCategoryName), page, pageSize)
}

/** 全部未删除材料的审核记录（含已通过，工作台审批中心只读汇总用，浅拷贝） */
export function listMaterialAuditRecordsMock() {
  // 带分类名：工作台审批单按上传表单回显「所属分类」
  return mockMaterials.filter((m) => !m.deleted).map(withCategoryName)
}

/**
 * 审核材料（pass=true 通过 / false 驳回，驳回须附理由）
 * 页面与工作台审批中心共用此函数：仅具备材料审核按钮权限的用户可处理「待审核」材料
 */
export function auditMaterialMock(id, data) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material || material.deleted) throw new Error('材料不存在')
  if (!viewer().canAudit) throw new Error('无材料审核按钮权限')
  if (material.auditStatus !== AUDIT_PENDING) throw new Error('该审批已被处理')
  const pass = !!data?.pass
  const remark = String(data?.auditRemark ?? '').trim()
  if (!pass && !remark) throw new Error('驳回理由不能为空')
  // 驳回理由长度上限与前端驳回弹窗一致
  if (!pass && remark.length > 200) throw new Error('驳回理由不能超过 200 字')
  // 改写前拷贝：日志出审核状态/审核人/审核时间/审核意见前后值
  const before = { ...material }
  material.auditStatus = pass ? AUDIT_APPROVED : AUDIT_REJECTED
  material.auditor = loginUser().name
  // 处理人人员档案编号：「我已审批」只按它认人
  material.auditorId = loginUser().id
  material.auditTime = nowDateTime()
  material.auditRemark = pass ? '' : remark
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'status',
    summary: pass
      ? `材料上传审核通过：「${material.materialName}」进入知识库`
      : `材料上传审核驳回：「${material.materialName}」，驳回理由：${material.auditRemark}`,
    before,
    after: material
  })
  return withCategoryName(material)
}

/** 申请人撤回尚未审核的材料上传，撤回后材料不再进入审核队列。 */
export function withdrawMaterialAuditMock(id, _operatorId?) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material || material.deleted) throw new Error('材料不存在')
  if (material.auditStatus !== AUDIT_PENDING) throw new Error('仅待审核材料可撤回')
  const me = viewer()
  // me 取自 mock 侧登录人（viewer → currentUser），不再比对 operatorId 形参：身份只认登录人
  // 只按上传人编号认人：缺编号一律拒绝，按姓名反查或比对在重名时会让同名的另一个人撤回
  if (
    material.uploaderId == null ||
    me.id == null ||
    Number(material.uploaderId) !== Number(me.id)
  ) {
    throw new Error('仅上传人本人可撤回')
  }
  const before = { ...material }
  material.auditStatus = '已撤回'
  material.auditor = me.name
  material.auditorId = me.id
  material.auditTime = nowDateTime()
  material.auditRemark = '申请人主动撤回审批申请'
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'status',
    summary: `申请人撤回材料审核：「${material.materialName}」`,
    before,
    after: material
  })
  return true
}

/**
 * 上传人重新提交已驳回、已撤回的材料审核：材料编号不变，重新进入审核队列
 * （修改内容走编辑接口，先改后提交）
 */
export function resubmitMaterialAuditMock(id) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material || material.deleted) throw new Error('材料不存在')
  if (material.auditStatus !== AUDIT_REJECTED && material.auditStatus !== '已撤回') {
    throw new Error('仅已驳回、已撤回的材料可重新提交')
  }
  const me = viewer()
  // 与撤回同口径：只按上传人编号认人，缺编号一律拒绝
  if (
    material.uploaderId == null ||
    me.id == null ||
    Number(material.uploaderId) !== Number(me.id)
  ) {
    throw new Error('仅上传人本人可重新提交')
  }
  const before = { ...material }
  material.auditStatus = AUDIT_PENDING
  material.auditor = ''
  material.auditorId = null
  material.auditTime = ''
  material.auditRemark = ''
  // 审批中心按此显示提交时间；上传时间保持首次上传
  material.submitTime = nowDateTime()
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'status',
    summary: `重新提交材料审核：「${material.materialName}」`,
    before,
    after: material
  })
  return withCategoryName(material)
}

/**
 * 编辑材料元信息（仅材料名称、所属分类、材料说明可改；
 * 文件格式/大小/上传人/上传时间等派生字段不可改，审核状态保持不变）
 */
export function updateMaterialMock(id, data) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  // 上传审核在途：审核人看的是实时材料，改了就不是提交时那份（前端编辑入口只对已通过、已驳回、已撤回材料开放，此处兜底）
  if (material.auditStatus === AUDIT_PENDING) throw new Error('材料审核中，审核完成前不可修改')
  // 已驳回、已撤回的材料只允许上传人本人修改：与重新提交同口径，只按上传人编号认人，缺编号一律拒绝
  if (material.auditStatus === AUDIT_REJECTED || material.auditStatus === '已撤回') {
    const me = viewer()
    if (
      material.uploaderId == null ||
      me.id == null ||
      Number(material.uploaderId) !== Number(me.id)
    ) {
      throw new Error('仅上传人本人可修改已驳回、已撤回的材料')
    }
  }
  // 变更前快照，用于字段级差异比对
  const before = { ...material }
  // 校验合并后的值：未提交的字段沿用原值，名称/分类/说明与上传同口径
  const {
    materialName: nextName,
    categoryId: nextCategoryId,
    description: nextDescription
  } = assertMaterialMeta(
    data?.materialName ?? material.materialName,
    data?.categoryId ?? material.categoryId,
    data?.description ?? material.description ?? ''
  )
  // 手动构造字段差异：所属分类展示分类中文名而非 id（分类为动态数据，无静态枚举）
  const changes: AuditFieldChange[] = []
  if (nextName !== before.materialName) {
    changes.push({
      field: 'materialName',
      label: '材料名称',
      before: before.materialName,
      after: nextName
    })
  }
  if (Number(nextCategoryId) !== Number(before.categoryId)) {
    changes.push({
      field: 'categoryId',
      label: '所属分类',
      before: categoryName(before.categoryId) || '空',
      after: categoryName(nextCategoryId) || '空'
    })
  }
  if (nextDescription !== before.description) {
    changes.push({
      field: 'description',
      label: '材料说明',
      before: before.description || '空',
      after: nextDescription || '空'
    })
  }
  // 应用变更（只覆盖可编辑字段）
  material.materialName = nextName
  material.categoryId = nextCategoryId
  material.description = nextDescription
  // 用户点了保存就留痕：无字段变化记「保存（内容无变化）」，与 recordUpdate 口径一致
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'update',
    changes,
    summary: changes.length ? '' : '保存（内容无变化）'
  })
  return withCategoryName(material)
}

/** 删除材料（软删除进回收站） */
export function deleteMaterialMock(id) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  if (material.deleted) throw new Error('该材料已在回收站，不能重复删除')
  // 审核在途删除会让审核列表里的待审单静默消失（审核列表过滤已删除）
  if (material.auditStatus === AUDIT_PENDING) throw new Error('材料审核中，审核完成前不可删除')
  material.deleted = true
  // 删除人取实际操作人（材料删除全员可用）
  material.deleter = loginUser().name
  material.deleteTime = nowDateTime()
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'delete',
    summary: `删除标书材料「${material.materialName}」（移入回收站）`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: material
  })
  return true
}

// ==================== 回收站（按角色按钮权限控制） ====================

/** 回收站列表（已软删除的材料） */
export function getRecycleListMock(params = {}) {
  if (!viewer().canRecycle) throw new Error('无回收站按钮权限')
  const { name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter((m) => m.deleted)
  if (String(name ?? '').trim()) list = list.filter((m) => textHit(m.materialName, name))
  list.sort(byUploadTimeDesc)
  return paginate(list.map(withCategoryName), page, pageSize)
}

/** 回收站动作公共守卫：需具备回收站按钮权限，且只对回收站里的材料生效 */
function findRecycledMaterial(id, action) {
  if (!viewer().canRecycle) throw new Error('无回收站按钮权限')
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  if (!material.deleted) throw new Error('该材料不在回收站')
  return material
}

/** 恢复材料（从回收站还原到正式库并重新指定所属分类，保持原审核状态） */
export function restoreMaterialMock(id, data = {}) {
  const material = findRecycledMaterial(id, '恢复材料')
  // 原分类可能已在删除期间被移除，恢复时必须选定一个现存分类
  const nextCategoryId = Number(data?.categoryId)
  if (!mockCategories.some((c) => c.id === nextCategoryId)) throw new Error('请选择有效的所属分类')
  const changes: AuditFieldChange[] = []
  if (nextCategoryId !== Number(material.categoryId)) {
    changes.push({
      field: 'categoryId',
      label: '所属分类',
      before: categoryName(material.categoryId) || '空',
      after: categoryName(nextCategoryId)
    })
  }
  material.categoryId = nextCategoryId
  material.deleted = false
  material.deleter = ''
  material.deleteTime = ''
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.materialName,
    action: 'action',
    summary: `从回收站恢复标书材料「${material.materialName}」至分类「${categoryName(nextCategoryId)}」`,
    changes
  })
  return withCategoryName(material)
}

/** 彻底删除（从数据中移除，不可恢复） */
export function purgeMaterialMock(id) {
  const removed = findRecycledMaterial(id, '彻底删除')
  mockMaterials.splice(mockMaterials.indexOf(removed), 1)
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: removed.id,
    entityName: removed.materialName,
    action: 'delete',
    summary: `彻底删除标书材料「${removed.materialName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 借阅 ====================

/** 解析借阅目标证照（id/名称），查不到抛错；标书材料不设借阅，传其他类型一律拒绝 */
function resolveBorrowTarget(targetType, id) {
  if (targetType !== BORROW_TARGET_LICENSE) throw new Error('标书材料无需借阅，可直接预览与下载')
  const license = mockCreditLicenses.find((l) => l.id === id)
  if (!license) throw new Error('证照不存在')
  return { id: license.id, name: license.licenseName }
}

/** 借阅申请字段校验（与借阅弹窗同口径）：用途必填 ≤200 字、使用时间必填且起始不晚于结束 */
function assertBorrowForm(data) {
  const purpose = String(data?.purpose ?? '').trim()
  if (!purpose) throw new Error('请填写借阅用途')
  if (purpose.length > 200) throw new Error('借阅用途不能超过 200 个字')
  const startDate = String(data?.startDate ?? '').trim()
  const endDate = String(data?.endDate ?? '').trim()
  if (!startDate || !endDate) throw new Error('请选择使用时间')
  // 日期均为 YYYY-MM-DD，可直接按字符串比较
  if (startDate > endDate) throw new Error('使用时间的起始日期不能晚于结束日期')
  return { purpose, startDate, endDate }
}

/**
 * 提交证照借阅申请（填写用途、使用起止时间，落库即「待审批」）
 *
 * 仅接受 targetType=license；目标 id 取 targetId，兼容旧入参 materialId
 */
export function applyBorrowMock(data) {
  const targetType = data?.targetType
  const target = resolveBorrowTarget(targetType, Number(data?.targetId ?? data?.materialId))
  const form = assertBorrowForm(data)
  const me = loginUser()
  // 下载按申请人编号判定：没有人员档案的账号借出后也永远下载不了，申请时就拦下
  if (me.id == null && !isSuperAdmin()) {
    throw new Error('当前账号未关联人员档案，不能申请借阅')
  }
  const borrow = {
    id: nextBorrowId++,
    targetType,
    // materialId 承载借阅对象 id，licenseName 存证照名称快照（与资质证照的 licenseName 同一概念、同一编码）
    materialId: target.id,
    licenseName: target.name,
    applicant: me.name,
    applicantId: me.id,
    ...form,
    applyTime: nowDateTime(),
    status: BORROW_PENDING,
    approver: '',
    approveTime: '',
    approveRemark: ''
  }
  mockBorrows.unshift(borrow)
  recordAudit({
    entityType: 'creditLicense',
    entityId: target.id,
    entityName: target.name,
    action: 'action',
    summary: `申请借阅证照「${target.name}」，使用时间 ${form.startDate} 至 ${form.endDate}，借阅状态「${BORROW_PENDING}」`,
    // 借阅申请内容快照（借阅记录本身无独立日志实体，挂在被借对象下）
    data: borrowLogView(borrow)
  })
  // 返回与借阅列表同口径的派生字段（证照编号、类型名称、文件、下载权限），调用方不必再查一次列表
  return {
    ...withBorrowLicenseInfo(borrow),
    files: borrowFilesOf(borrow),
    canDownload: canDownloadBorrow(borrow)
  }
}

/**
 * 给借阅记录补对象编号（取证照编号）与借阅类型名称
 *
 * 证照编号可编辑，故读取时反查而非落快照；证照已删时为空串。返回浅拷贝，不写回 mockBorrows 种子。
 */
function withBorrowLicenseInfo(b) {
  if (!b) return b
  const code = mockCreditLicenses.find((l) => l.id === Number(b.materialId))?.licenseNo
  return {
    ...b,
    targetType: BORROW_TARGET_LICENSE,
    targetTypeName: BORROW_TARGET_LICENSE_NAME,
    licenseNo: code || ''
  }
}

/** 借阅记录可下载的文件：证照扫描件；证照已删时为空数组。读取时反查，扫描件可被编辑故不落快照 */
function borrowFilesOf(b) {
  const file = mockCreditLicenses.find((l) => l.id === Number(b.materialId))?.licenseFile
  return file ? [file] : []
}

/**
 * 本条借阅能否下载：管理员豁免；其余须是本人申请、已借出且今天在借阅期内（含两端）
 * 按记录判定而非按对象：同一对象别人借出的记录不给本人放行
 */
function canDownloadBorrow(b, user = viewer(), today = todayDateStr()) {
  if (user.isAdmin) return true
  return (
    b.status === BORROW_APPROVED &&
    user.id != null &&
    b.applicantId != null &&
    Number(b.applicantId) === Number(user.id) &&
    b.startDate <= today &&
    today <= b.endDate
  )
}

/**
 * 借阅记录是否在当前查看人的数据范围内：本人看自己的，上级（所在部门或上级部门负责人）看下属的，超管看全部
 * 认人只按人员编号；申请人编号缺失的存量记录（重名或档案查无此人）只有超级管理员可见
 */
function inBorrowScope(b, user = viewer()) {
  if (b.applicantId == null) return user.isAdmin
  return canAccessUserData(
    { id: user.id, isSuperAdmin: user.isAdmin },
    b.applicantId,
    isUserSubordinateMock
  )
}

/**
 * 借阅记录列表（可按状态、借阅类型筛选）
 * 页面查询按组织权限限定数据范围（scope 缺省即限定）；工作台审批中心汇总审批单时传 scope: 'all'
 */
export function getBorrowListMock(params = {}) {
  const { status, targetType, scope, page = 1, pageSize = 20 } = params || {}
  let list = [...mockBorrows]
  if (scope !== 'all') {
    const user = viewer()
    list = list.filter((b) => inBorrowScope(b, user))
  }
  if (status) list = list.filter((b) => b.status === status)
  // 仅存证照借阅：按其他类型筛选为空
  if (targetType && targetType !== BORROW_TARGET_LICENSE) list = []
  const paged = paginate(list, page, pageSize)
  // 编号/文件/下载权限只对当页记录派生，避免整表反查
  paged.list = paged.list.map((b) => ({
    ...withBorrowLicenseInfo(b),
    files: borrowFilesOf(b),
    canDownload: canDownloadBorrow(b)
  }))
  return paged
}

/**
 * 审批借阅申请（pass=true 借出 / false 驳回，驳回须附理由）
 * 页面与工作台审批中心共用此函数：仅具备借阅审批按钮权限的用户可处理「待审批」申请
 */
export function approveBorrowMock(id, data) {
  if (!viewer().canBorrowApprove) throw new Error('无借阅审批按钮权限')
  const borrow = mockBorrows.find((b) => b.id === Number(id))
  if (!borrow) throw new Error('借阅申请不存在')
  if (borrow.status !== BORROW_PENDING) throw new Error('该审批已被处理')
  const pass = !!data?.pass
  const remark = String(data?.approveRemark ?? '').trim()
  if (!pass && !remark) throw new Error('驳回理由不能为空')
  const before = borrowLogView(borrow)
  borrow.status = pass ? BORROW_APPROVED : BORROW_REJECTED
  borrow.approver = loginUser().name
  // 处理人人员档案编号：「我已审批」只按它认人
  borrow.handlerId = loginUser().id
  borrow.approveTime = nowDateTime()
  borrow.approveRemark = pass ? '' : remark
  recordAudit({
    entityType: 'creditLicense',
    entityId: borrow.materialId,
    entityName: borrow.licenseName,
    action: 'action',
    summary: pass
      ? `借阅审批通过：「${borrow.licenseName}」借出给${borrow.applicant}`
      : `借阅审批驳回：「${borrow.licenseName}」，驳回理由：${borrow.approveRemark}`,
    before,
    after: borrowLogView(borrow)
  })
  return { ...borrow }
}

/** 申请人撤回仍在审批中的证照借阅申请。 */
export function withdrawBorrowMock(id, _operatorId) {
  const borrow = mockBorrows.find((b) => b.id === Number(id))
  if (!borrow) throw new Error('借阅申请不存在')
  if (borrow.status !== BORROW_PENDING) throw new Error('仅审批中的申请可撤回')
  const me = viewer()
  // me 取自 mock 侧登录人（viewer → currentUser），不再比对 operatorId 形参：身份只认登录人
  if (me.id == null || borrow.applicantId == null || Number(borrow.applicantId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const before = borrowLogView(borrow)
  borrow.status = '已撤回'
  borrow.approver = me.name
  borrow.handlerId = me.id
  borrow.approveTime = nowDateTime()
  borrow.approveRemark = '申请人主动撤回审批申请'
  recordAudit({
    entityType: 'creditLicense',
    entityId: borrow.materialId,
    entityName: borrow.licenseName,
    action: 'action',
    summary: `申请人撤回证照借阅：「${borrow.licenseName}」`,
    before,
    after: borrowLogView(borrow)
  })
  return true
}

/** 证照删除导致借阅申请作废时记录的驳回理由（借阅记录「驳回理由」列与审批中心审批记录展示） */
export const BORROW_VOID_REMARK = '借阅证照已删除，申请自动作废'

/**
 * 证照删除时作废其名下「待审批」的借阅申请：状态落「已驳回」（工作台叫法同名），
 * 审批人记「系统」、不记处理人编号，审批中心与借阅审批接口均按「该审批已被处理」拦截。
 * 由 deleteLicenseMock 在证照移除后调用（函数体内调用，双向 import 不触发 TDZ）
 * @returns 作废的申请条数
 */
export function voidPendingLicenseBorrowsMock(licenseId) {
  const pending = mockBorrows.filter(
    (b) => Number(b.materialId) === Number(licenseId) && b.status === BORROW_PENDING
  )
  pending.forEach((borrow) => {
    const before = borrowLogView(borrow)
    borrow.status = BORROW_REJECTED
    borrow.approver = SYSTEM_OPERATOR
    borrow.handlerId = null
    borrow.approveTime = nowDateTime()
    borrow.approveRemark = BORROW_VOID_REMARK
    recordAudit({
      entityType: 'creditLicense',
      entityId: borrow.materialId,
      entityName: borrow.licenseName,
      action: 'action',
      operator: SYSTEM_OPERATOR,
      summary: `证照已删除，借阅申请自动作废：「${borrow.licenseName}」，申请人：${borrow.applicant}`,
      before,
      after: borrowLogView(borrow)
    })
  })
  return pending.length
}

// ==================== 操作日志基线登记 ====================
registerAuditBaseline('biddingMaterial', {
  records: () => mockMaterials,
  id: (m) => m.id,
  name: (m) => m.materialName,
  operator: (m) => m.uploader,
  // 材料无 createTime，上传时刻即建档时刻
  time: (m) => m.uploadTime,
  summary: (m, name) => `上传标书材料「${name}」`,
  // 材料 auditStatus：待审核 → 已通过 / 已驳回；deleted 为软删除（回收站）
  derive: (m) => {
    const acts = []
    // 审核有真实 auditor 字段，直接用它当操作人（不继承上传人）；
    // 种子读加载期快照（运行时撤回、重新提交、审核由 recordAudit 记录），运行时上传的材料有新增日志、基线让位
    const auditStatus = m.seedAuditStatus ?? m.auditStatus
    const auditor = (m.seedAuditStatus != null ? m.seedAuditor : m.auditor) || '超级管理员'
    if (auditStatus === AUDIT_APPROVED) {
      acts.push({
        action: 'action',
        operator: auditor,
        summary: `审核通过标书材料「${m.materialName}」`
      })
    } else if (auditStatus === AUDIT_REJECTED) {
      acts.push({
        action: 'action',
        operator: auditor,
        summary: `审核驳回标书材料「${m.materialName}」`
      })
    }
    if (m.deleted) {
      acts.push({
        action: 'delete',
        // 删除人取记录上的实际操作人；无记录时回落上传人（材料删除全员可用）
        operator: m.deleter || m.uploader,
        summary: `删除标书材料「${m.materialName}」，移入回收站`
      })
    }
    return acts
  },
  // 审核结果由 derive 的审核动作承载；上传时的材料只有待审核状态，不该在快照里就显示审核意见
  // seedAuditStatus / seedAuditor 是加载期内部快照，不属于材料字段
  snapshotExclude: [
    'auditStatus',
    'auditor',
    'auditTime',
    'auditRemark',
    'seedAuditStatus',
    'seedAuditor'
  ]
})

registerAuditBaseline('biddingMaterialCategory', {
  records: () => mockCategories,
  id: (c) => c.id,
  name: (c) => c.name,
  operator: (c) => c.creator,
  time: (c) => c.createTime,
  summary: (c, name) => `新增材料分类「${name}」`
})
