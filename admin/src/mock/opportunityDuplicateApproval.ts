// @ts-nocheck
/** 重复商机创建审批：命中客户单位 + 联系人姓名后冻结申请，审批通过才生成商机。 */
import { nowDateTime } from '@/utils/dataprocess/format'
import { recordAudit } from './auditLog'
import { getNodeApprover } from './approverConfig'
import { assertApprover, assertCurrentPerson, currentUser } from './currentUser'
import {
  addOpportunityMock,
  findOpportunityDuplicatesMock,
  getOpportunityRowsForMockAudit
} from './opportunity'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'
import { alignPersonIdsByName, backfillHandlerIdsByUniqueName } from './organization'
import { normalizeOpportunityDuplicateContact } from './opportunityDomain'

const FLOW_KEY = 'opportunityCreate'
const NODE_NAME = '重复商机创建审批'
export const OPPORTUNITY_DUPLICATE_APPROVAL_ID_BASE = 710000
const requests = [
  {
    id: 1,
    serialNo: 'SJCF-0001',
    submitter: '张伟',
    submitterId: 2,
    submitTime: '2026-11-10 10:20:00',
    status: '审批中',
    approverId: 1,
    approverName: '超级管理员',
    handler: '',
    comment: '',
    handleTime: null,
    opportunityId: null,
    opportunityFields: {
      name: '判重审批演示-中石化华东分公司',
      customerId: 2,
      customerName: '中石化华东分公司',
      contactName: '判重演示联系人',
      contactPhone: '13900000001',
      source: 4,
      leadLevel: 'A',
      leadObtainDate: '2026-11-10',
      budget: 760,
      businessTypes: [1],
      industryLine: '能源石化',
      deptId: 22,
      deptName: '市场部'
    },
    duplicateMatches: [
      {
        id: 901,
        code: 'SJ-901',
        name: '判重演示-进行中商机A',
        ownerName: '张伟',
        deptName: '市场部'
      },
      {
        id: 902,
        code: 'SJ-902',
        name: '判重演示-进行中商机B',
        ownerName: '陈杰',
        deptName: '销售部'
      }
    ]
  }
]

requests.push(
  {
    id: 2,
    serialNo: 'SJCF-0002',
    submitter: '陈杰',
    submitterId: 3,
    submitTime: '2026-11-09 14:10:00',
    status: '审批中',
    approverId: 1,
    approverName: '超级管理员',
    handler: '',
    comment: '',
    handleTime: null,
    opportunityId: null,
    opportunityFields: {
      name: '线索判重-新增商机申请',
      customerId: 4,
      customerName: '北京数字政务服务中心',
      contactName: '线索判重联系人',
      source: 5,
      leadLevel: 'B',
      leadObtainDate: '2026-11-09',
      budget: 860,
      businessTypes: [2],
      industryLine: '电信',
      deptId: 33,
      deptName: '销售部'
    },
    duplicateMatches: [
      {
        id: 907,
        code: 'SJ-907',
        name: '线索判重-平台建设项目',
        ownerName: '赵丽华',
        deptName: '市场部'
      },
      {
        id: 908,
        code: 'SJ-908',
        name: '线索判重-政务数据项目',
        ownerName: '王强',
        deptName: '运维部'
      }
    ]
  },
  {
    id: 3,
    serialNo: 'SJCF-0003',
    submitter: '李慧敏',
    submitterId: 4,
    submitTime: '2026-11-06 09:40:00',
    status: '审批通过',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '客户关系已核实，同意继续创建',
    handleTime: '2026-11-06 16:20:00',
    opportunityId: null,
    opportunityFields: {
      name: '多条命中-新增商机申请',
      customerId: 22,
      customerName: '三一重工股份有限公司',
      contactName: '多条命中联系人',
      source: 4,
      leadLevel: 'A',
      leadObtainDate: '2026-11-06',
      budget: 1180,
      businessTypes: [1],
      industryLine: '制造业',
      deptId: 31,
      deptName: '财务部'
    },
    duplicateMatches: [
      {
        id: 910,
        code: 'SJ-910',
        name: '多条命中-产线采集项目',
        ownerName: '张伟',
        deptName: '市场部'
      },
      {
        id: 911,
        code: 'SJ-911',
        name: '多条命中-设备联网项目',
        ownerName: '陈杰',
        deptName: '销售部'
      },
      {
        id: 912,
        code: 'SJ-912',
        name: '多条命中-智能制造项目',
        ownerName: '孙国庆',
        deptName: '销售部'
      }
    ]
  },
  {
    id: 4,
    serialNo: 'SJCF-0004',
    submitter: '王强',
    submitterId: 5,
    submitTime: '2026-11-05 11:25:00',
    status: '已驳回',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '请先补充客户沟通记录',
    handleTime: '2026-11-05 15:05:00',
    opportunityId: null,
    opportunityFields: {
      name: '审批演示-新增商机申请',
      customerId: 1,
      customerName: '中石化集团有限公司',
      contactName: '审批演示联系人',
      source: 1,
      leadLevel: 'C',
      leadObtainDate: '2026-11-05',
      budget: 520,
      businessTypes: [2],
      industryLine: '能源石化',
      deptId: 23,
      deptName: '运维部'
    },
    duplicateMatches: [
      {
        id: 913,
        code: 'SJ-913',
        name: '审批演示-能源管理项目',
        ownerName: '超级管理员',
        deptName: '总公司'
      }
    ]
  }
)

const duplicateCandidates = getOpportunityRowsForMockAudit()
for (let index = 0; index < 6; index += 1) {
  const template = requests[index % 4]
  const customerCandidates = duplicateCandidates.filter(
    (opportunity) =>
      Number(opportunity.customerId) === Number(template.opportunityFields.customerId)
  )
  const matches = customerCandidates.slice(0, 2).map((opportunity) => ({
    id: opportunity.id,
    code: opportunity.code,
    name: opportunity.name,
    ownerName: opportunity.ownerName,
    deptName: opportunity.deptName || opportunity.departmentName
  }))
  if (!matches.length) continue
  const id = index + 5
  const status = ['审批中', '审批通过', '已驳回'][index % 3]
  requests.push({
    ...structuredClone(template),
    id,
    serialNo: `SJCF-${String(id).padStart(4, '0')}`,
    submitTime: `2026-10-${String(20 + index).padStart(2, '0')} 10:30:00`,
    status,
    handler: status === '审批中' ? '' : '超级管理员',
    comment:
      status === '审批通过'
        ? '客户与项目关系已复核，同意申请'
        : status === '已驳回'
          ? '请补充本项目独立的需求及预算依据'
          : '',
    handleTime:
      status === '审批中' ? null : `2026-10-${String(20 + index).padStart(2, '0')} 16:00:00`,
    opportunityFields: {
      ...structuredClone(template.opportunityFields),
      name: `补全判重申请-${String(id).padStart(3, '0')}`,
      contactName: `判重申请联系人${id}`,
      contactPhone: `1391000${String(id).padStart(4, '0')}`
    },
    duplicateMatches: matches
  })
}

// 提交人 ID 按姓名对齐人员档案：种子里 ID 与姓名各写一份，审批单可见范围按 submitterId 判定
alignPersonIdsByName(requests, [['submitterId', 'submitter']])
// 种子只记处理人姓名：按唯一姓名补处理人编号，「我已审批」只按编号认人
backfillHandlerIdsByUniqueName(requests)

let nextRequestId = 5

function clone(value) {
  return value == null ? value : structuredClone(value)
}

function createRequest(data, duplicateMatches) {
  const id = nextRequestId++
  const approver = getNodeApprover(FLOW_KEY, NODE_NAME)
  // 提交人姓名与编号同取 currentUser()；编号存人员档案编号，不取登录账号编号：两套编号不同源，账号 3 会撞上档案 3
  const me = currentUser()
  return {
    id,
    serialNo: `SJCF-${String(id).padStart(4, '0')}`,
    submitter: me.name,
    submitterId: me.id,
    submitTime: nowDateTime(),
    status: '审批中',
    approverId: approver.id,
    approverName: approver.name,
    handler: '',
    comment: '',
    handleTime: null,
    opportunityId: null,
    opportunityFields: clone(data),
    duplicateMatches: clone(duplicateMatches)
  }
}

/** 提交重复商机创建审批，申请单冻结完整表单与命中商机摘要。 */
export function submitOpportunityDuplicateApprovalMock(data = {}, duplicateMatches: any[] = []) {
  const matches = Array.isArray(duplicateMatches) ? duplicateMatches : []
  if (!matches.length) throw new Error('未检测到重复商机，无需提交重复审批')
  // 与 createRequest 同口径：按人员档案编号判在途；未关联档案时 id 为空，
  // 两边都为 null 的 === 会让不同人的在途单互相拦截，故提交前先拦下
  const applicantId = assertCurrentPerson('提交重复商机审批').id
  // 在途限制按「同申请人 + 同所属客户 + 同联系人姓名」：不同客户联系人组合可同时在途
  const customerId = data.customerId ?? null
  const contactName = normalizeOpportunityDuplicateContact(data.contactName)
  const pending = requests.find(
    (item) =>
      item.status === '审批中' &&
      item.submitterId === applicantId &&
      (item.opportunityFields?.customerId ?? null) === customerId &&
      normalizeOpportunityDuplicateContact(item.opportunityFields?.contactName) === contactName
  )
  if (pending) throw new Error('该客户联系人已有重复商机创建审批在途，请勿重复提交')
  const request = createRequest(data, matches)
  requests.unshift(request)
  recordAudit({
    entityType: 'opportunity',
    entityId: 0,
    entityName: data.name || data.customerName || '',
    action: 'action',
    summary: `提交重复商机创建审批（申请单 ${request.serialNo}，审批人：${request.approverName}）`,
    data: { ...data, duplicateMatches: matches }
  })
  return clone(request)
}

/** 处理重复商机创建审批；通过时复核新增冲突，再生成商机。 */
export function handleOpportunityDuplicateApprovalMock(requestId, body = {}) {
  // 指定审批人（或超管）处理时不受申请人数据范围限制，其余人仍走数据范围校验
  const pending = requests.find((item) => item.id === Number(requestId) && item.status === '审批中')
  return runAsApproverOf([pending?.approverId], () =>
    handleOpportunityDuplicateApproval(requestId, body)
  )
}

/** 重复商机创建审批处理本体：审批人校验、生成商机与日志 */
function handleOpportunityDuplicateApproval(requestId, body = {}) {
  const request = requests.find((item) => item.id === Number(requestId))
  if (!request) throw new Error('重复商机创建审批单不存在')
  assertCurrentUserCanAccessData(request.submitterId, '重复商机审批单')
  if (request.status !== '审批中') throw new Error('该审批单已处理')
  const handler = assertApprover({ id: request.approverId, name: request.approverName })
  const result = body.result
  if (!['通过', '驳回'].includes(result)) throw new Error('审批结果无效')
  const comment = String(body.comment || '').trim()
  if (result === '驳回' && !comment) throw new Error('驳回时请填写审批意见')
  if (result === '通过') {
    const baselineIds = new Set(request.duplicateMatches.map((item) => Number(item.id)))
    const newConflicts = findOpportunityDuplicatesMock(request.opportunityFields).filter(
      (item) => !baselineIds.has(Number(item.id))
    )
    if (newConflicts.length) throw new Error('审批期间出现新的重复商机，请重新核实后再审批')
    const opportunity = addOpportunityMock(request.opportunityFields)
    request.opportunityId = opportunity.id
  }
  request.status = result === '通过' ? '审批通过' : '已驳回'
  request.comment = comment
  request.handler = handler
  // 处理人人员档案编号：「我已审批」只按它认人（超管代审即超管本人编号）
  request.handlerId = currentUser().id
  request.handleTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: request.opportunityId || 0,
    entityName: request.opportunityFields.name || '',
    action: 'action',
    summary: `重复商机创建审批${result}${comment ? `（${comment}）` : ''}`,
    data: { requestId: request.id, duplicateMatches: request.duplicateMatches }
  })
  return clone(request)
}

/** 申请人撤回重复商机创建申请。 */
export function withdrawOpportunityDuplicateApprovalMock(requestId, _operatorId) {
  const request = requests.find((item) => item.id === Number(requestId))
  if (!request) throw new Error('重复商机创建审批单不存在')
  if (request.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (
    request.submitterId == null ||
    me.id == null ||
    Number(request.submitterId) !== Number(me.id)
  ) {
    throw new Error('仅申请人本人可撤回')
  }
  assertCurrentUserCanAccessData(request.submitterId, '重复商机审批单')
  request.status = '已撤回'
  request.comment = '申请人主动撤回审批申请'
  request.handler = request.submitter
  request.handlerId = request.submitterId ?? null
  request.handleTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: request.opportunityId || 0,
    entityName: request.opportunityFields.name || '',
    action: 'action',
    operator: request.submitter,
    summary: `申请人撤回重复商机创建审批（申请单 ${request.serialNo}）`,
    data: { requestId: request.id, duplicateMatches: request.duplicateMatches }
  })
  return clone(request)
}

/** 全部申请单深拷贝；可见范围：能访问申请人数据，或当前用户是该单审批人 */
export function listOpportunityDuplicateRequestsMock() {
  return requests
    .filter(
      (request) =>
        currentUserCanAccessData(request.submitterId) ||
        currentUserIsApproverOf([request.approverId])
    )
    .map(clone)
}

/** 按 id 取申请单深拷贝；该单审批人可查看，不受申请人数据范围限制 */
export function getOpportunityDuplicateApprovalRequestMock(id) {
  const request = requests.find((item) => item.id === Number(id))
  if (request && !currentUserIsApproverOf([request.approverId])) {
    assertCurrentUserCanAccessData(request.submitterId, '重复商机审批单')
  }
  return request ? clone(request) : null
}
