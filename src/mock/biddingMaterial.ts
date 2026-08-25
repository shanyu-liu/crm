// @ts-nocheck
/**
 * 标书材料库 Mock 数据（知识库式）
 * - 材料按分类树归档，全员可上传，上传后进入审核队列，审核通过才进入正式库
 * - 借阅走「申请→审批→借出」流程，删除为软删除进回收站（可恢复 / 彻底删除，仅管理员）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit } from './auditLog'
import type { AuditFieldChange } from './auditLog'
import { stampBizCode, nextBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'

// 当前登录用户（纯前端演示：默认超级管理员，isAdmin 控制回收站等管理员专属能力）
const currentUser = { name: '超级管理员', isAdmin: true }

// 审核状态枚举
const AUDIT_PENDING = '待审核'
const AUDIT_APPROVED = '已通过'
const AUDIT_REJECTED = '已驳回'

// 借阅状态枚举
const BORROW_PENDING = '待审批'
const BORROW_APPROVED = '已借出'
const BORROW_REJECTED = '已驳回'

// 分类树（两级：parentId 为 null 是一级分类）
let mockCategories = [
  { id: 1, name: '企业资信', parentId: null },
  { id: 2, name: '技术资料', parentId: null },
  { id: 3, name: '业绩资料', parentId: null },
  { id: 4, name: '人员资料', parentId: null },
  { id: 5, name: '资质证书', parentId: 1 },
  { id: 6, name: '财务报表', parentId: 1 }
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
let mockMaterials = [
  {
    id: 1,
    categoryId: 1,
    name: '企业营业执照及资质证书',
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
    name: '智能巡检类似项目业绩',
    attachments: [
      { fileName: '智能巡检项目合同汇编.docx', fileFormat: 'DOCX', fileSize: 512 }
    ],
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
    name: '项目负责人及技术人员证书',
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
    name: '智能巡检技术方案说明书',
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
    name: 'CMMI5及信息安全认证证书',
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
    name: '近三年财务审计报告',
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
    name: '调度自动化技术响应文件',
    attachments: [
      { fileName: '调度系统技术偏离表.docx', fileFormat: 'DOCX', fileSize: 1780 }
    ],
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
    name: '电力调度系统项目业绩',
    attachments: [
      { fileName: '省级电网调度系统合同.pdf', fileFormat: 'PDF', fileSize: 920 }
    ],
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
    name: '核心团队人员简历汇编',
    attachments: [
      { fileName: '项目团队人员配置表.docx', fileFormat: 'DOCX', fileSize: 430 }
    ],
    description: '项目团队人员配置表',
    uploader: '李娜',
    uploadTime: '2026-06-25 15:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-06-26 09:00:00',
    auditRemark: '',
    deleted: true,
    deleteTime: '2026-07-10 09:00:00'
  },
  {
    id: 10,
    categoryId: 1,
    name: '过期企业资质旧版',
    attachments: [
      { fileName: '旧版企业资质证书.pdf', fileFormat: 'PDF', fileSize: 760 }
    ],
    description: '已被新版替换的旧资质文件',
    uploader: '超级管理员',
    uploadTime: '2026-05-10 09:00:00',
    auditStatus: AUDIT_APPROVED,
    auditor: '超级管理员',
    auditTime: '2026-05-10 10:00:00',
    auditRemark: '',
    deleted: true,
    deleteTime: '2026-07-11 14:00:00'
  }
]
// 业务编号补齐（CL-年月-流水-校验位）：材料无 createTime，年月取自 uploadTime
stampBizCode(mockMaterials, 'material', { timeField: 'uploadTime' })

let nextMaterialId = 20
// 借阅记录（materialId 关联材料，status 借阅状态）
let mockBorrows = [
  {
    id: 1,
    materialId: 1,
    materialName: '企业营业执照及资质证书',
    applicant: '张伟',
    purpose: '南方电网输电线路监测项目投标',
    startDate: '2026-07-15',
    endDate: '2026-07-20',
    applyTime: '2026-07-14 10:00:00',
    status: BORROW_APPROVED,
    approver: '超级管理员',
    approveTime: '2026-07-14 14:00:00',
    approveRemark: ''
  },
  {
    id: 2,
    materialId: 4,
    materialName: '智能巡检技术方案说明书',
    applicant: '李娜',
    purpose: '智慧病房项目技术方案参考',
    startDate: '2026-07-18',
    endDate: '2026-07-25',
    applyTime: '2026-07-16 09:30:00',
    status: BORROW_PENDING,
    approver: '',
    approveTime: '',
    approveRemark: ''
  }
]
let nextBorrowId = 3

// 注册标书材料审计字段中文名（材料库按材料维度查看操作日志）
registerEntityFields('biddingMaterial', {
  name: '材料名称',
  categoryId: '所属分类',
  fileFormat: '文件格式',
  fileSize: '文件大小(KB)',
  description: '材料说明',
  auditStatus: '审核状态'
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

// ==================== 当前用户 ====================

/** 获取当前登录用户信息（含是否管理员，用于控制回收站等能力） */
export function getMaterialCurrentUserMock() {
  return { ...currentUser }
}

// ==================== 分类 ====================

/** 分类列表（平铺，前端自行组树） */
export function getCategoryListMock() {
  return mockCategories.map((c) => ({ ...c }))
}

/** 新增分类 */
export function addCategoryMock(data) {
  const cat = {
    id: nextCategoryId++,
    name: (data.name || '').trim(),
    parentId: data.parentId ?? null
  }
  mockCategories.push(cat)
  recordAudit({
    entityType: 'biddingMaterialCategory',
    entityId: cat.id,
    entityName: cat.name,
    action: 'create',
    summary: `新增材料分类「${cat.name}」`
  })
  return cat
}

/** 重命名分类 */
export function updateCategoryMock(id, data) {
  const cat = mockCategories.find((c) => c.id === Number(id))
  if (!cat) throw new Error('分类不存在')
  const oldName = cat.name
  if (data.name !== undefined) cat.name = String(data.name).trim()
  recordAudit({
    entityType: 'biddingMaterialCategory',
    entityId: cat.id,
    entityName: cat.name,
    action: 'update',
    summary: `重命名材料分类「${oldName}」为「${cat.name}」`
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
    summary: `删除材料分类「${removed.name}」`
  })
  return true
}

// ==================== 材料 ====================

/** 正式材料库列表（仅已通过、未删除；按分类可含子级筛选） */
export function getMaterialListMock(params = {}) {
  const { categoryId, name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter((m) => !m.deleted && m.auditStatus === AUDIT_APPROVED)
  if (categoryId) {
    const ids = collectCategoryIds(categoryId)
    list = list.filter((m) => ids.includes(m.categoryId))
  }
  // 关键词同时匹配材料名称与材料说明
  if (name) list = list.filter((m) => m.name.includes(name) || (m.description || '').includes(name))
  return paginate(list.map(withCategoryName), page, pageSize)
}

/** 上传材料（全员可上传，落库即「待审核」，等待管理员审核后进入正式库） */
export function uploadMaterialMock(data) {
  const attachments = Array.isArray(data.attachments) ? data.attachments : []
  // 服务端兜底：与客户端必填规则对齐，空附件直接拒绝，避免落库后派生出空格式/零大小脏数据
  if (!attachments.length) throw new Error('请至少上传一个文件')
  const materialId = nextMaterialId++
  const uploadedAt = new Date().toLocaleString('zh-CN')
  const newMaterial = {
    id: materialId,
    code: nextBizCode('material', materialId, uploadedAt),
    categoryId: data.categoryId ?? null,
    name: data.name || '',
    attachments,
    description: data.description || '',
    uploader: currentUser.name,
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
    entityName: newMaterial.name,
    action: 'create',
    summary: `上传标书材料「${newMaterial.name}」，等待审核`
  })
  return withCategoryName(newMaterial)
}

/** 待审核队列（待审核 + 已驳回，供管理员处理） */
export function getAuditListMock(params = {}) {
  const { auditStatus, name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter(
    (m) => !m.deleted && m.auditStatus !== AUDIT_APPROVED
  )
  if (auditStatus) list = list.filter((m) => m.auditStatus === auditStatus)
  if (name) list = list.filter((m) => m.name.includes(name))
  return paginate(list.map(withCategoryName), page, pageSize)
}

/** 审核材料（pass=true 通过 / false 驳回，驳回须附理由） */
export function auditMaterialMock(id, data) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  const pass = !!data.pass
  material.auditStatus = pass ? AUDIT_APPROVED : AUDIT_REJECTED
  material.auditor = currentUser.name
  material.auditTime = new Date().toLocaleString('zh-CN')
  material.auditRemark = pass ? '' : data.auditRemark || ''
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.name,
    action: 'status',
    summary: pass
      ? `审核通过标书材料「${material.name}」`
      : `驳回标书材料「${material.name}」：${material.auditRemark}`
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
  // 变更前快照，用于字段级差异比对
  const before = { ...material }
  const nextName = (data.name ?? material.name).trim()
  const nextCategoryId = data.categoryId ?? material.categoryId
  const nextDescription = data.description ?? material.description
  // 手动构造字段差异：所属分类展示分类中文名而非 id（分类为动态数据，无静态枚举）
  const changes: AuditFieldChange[] = []
  if (nextName !== before.name) {
    changes.push({ field: 'name', label: '材料名称', before: before.name, after: nextName })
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
  material.name = nextName
  material.categoryId = nextCategoryId
  material.description = nextDescription
  // 有实际变更才记录操作日志
  if (changes.length) {
    recordAudit({
      entityType: 'biddingMaterial',
      entityId: material.id,
      entityName: material.name,
      action: 'update',
      changes
    })
  }
  return withCategoryName(material)
}

/** 删除材料（软删除进回收站） */
export function deleteMaterialMock(id) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  material.deleted = true
  material.deleteTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.name,
    action: 'delete',
    summary: `删除标书材料「${material.name}」（移入回收站）`
  })
  return true
}

// ==================== 回收站（仅管理员） ====================

/** 回收站列表（已软删除的材料） */
export function getRecycleListMock(params = {}) {
  const { name, page = 1, pageSize = 20 } = params || {}
  let list = mockMaterials.filter((m) => m.deleted)
  if (name) list = list.filter((m) => m.name.includes(name))
  return paginate(list.map(withCategoryName), page, pageSize)
}

/** 恢复材料（从回收站还原到正式库，保持原审核状态） */
export function restoreMaterialMock(id) {
  const material = mockMaterials.find((m) => m.id === Number(id))
  if (!material) throw new Error('材料不存在')
  material.deleted = false
  material.deleteTime = ''
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.name,
    action: 'action',
    summary: `从回收站恢复标书材料「${material.name}」`
  })
  return withCategoryName(material)
}

/** 彻底删除（从数据中移除，不可恢复） */
export function purgeMaterialMock(id) {
  const index = mockMaterials.findIndex((m) => m.id === Number(id))
  if (index === -1) throw new Error('材料不存在')
  const removed = mockMaterials[index]
  mockMaterials.splice(index, 1)
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: removed.id,
    entityName: removed.name,
    action: 'delete',
    summary: `彻底删除标书材料「${removed.name}」`
  })
  return true
}

// ==================== 借阅 ====================

/** 提交借阅申请（填写用途、使用起止时间，落库即「待审批」） */
export function applyBorrowMock(data) {
  const material = mockMaterials.find((m) => m.id === Number(data.materialId))
  if (!material) throw new Error('材料不存在')
  const borrow = {
    id: nextBorrowId++,
    materialId: material.id,
    materialName: material.name,
    applicant: currentUser.name,
    purpose: data.purpose || '',
    startDate: data.startDate || '',
    endDate: data.endDate || '',
    applyTime: new Date().toLocaleString('zh-CN'),
    status: BORROW_PENDING,
    approver: '',
    approveTime: '',
    approveRemark: ''
  }
  mockBorrows.unshift(borrow)
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: material.id,
    entityName: material.name,
    action: 'action',
    summary: `申请借阅标书材料「${material.name}」`
  })
  return { ...borrow }
}

/** 借阅审批列表（可按状态筛选） */
export function getBorrowListMock(params = {}) {
  const { status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockBorrows]
  if (status) list = list.filter((b) => b.status === status)
  return paginate(list, page, pageSize)
}

/** 审批借阅申请（pass=true 借出 / false 驳回，驳回须附理由） */
export function approveBorrowMock(id, data) {
  const borrow = mockBorrows.find((b) => b.id === Number(id))
  if (!borrow) throw new Error('借阅申请不存在')
  const pass = !!data.pass
  borrow.status = pass ? BORROW_APPROVED : BORROW_REJECTED
  borrow.approver = currentUser.name
  borrow.approveTime = new Date().toLocaleString('zh-CN')
  borrow.approveRemark = pass ? '' : data.approveRemark || ''
  recordAudit({
    entityType: 'biddingMaterial',
    entityId: borrow.materialId,
    entityName: borrow.materialName,
    action: 'action',
    summary: pass
      ? `借阅审批通过：「${borrow.materialName}」借出给${borrow.applicant}`
      : `驳回借阅申请「${borrow.materialName}」：${borrow.approveRemark}`
  })
  return { ...borrow }
}




