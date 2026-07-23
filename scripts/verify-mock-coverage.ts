import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as bidding from '../src/mock/bidding'
import * as biddingFee from '../src/mock/biddingFee'
import * as biddingReview from '../src/mock/biddingReview'
import * as contract from '../src/mock/contract'
import * as contractFlow from '../src/mock/contractFlow'
import * as crawlerConfig from '../src/mock/crawlerConfig'
import * as customer from '../src/mock/customer'
import * as dictionary from '../src/mock/dictionary'
import * as enterpriseCredit from '../src/mock/enterpriseCredit'
import * as opportunity from '../src/mock/opportunity'
import * as organization from '../src/mock/organization'
import * as permission from '../src/mock/permission'
import * as position from '../src/mock/position'
import * as taskMonitor from '../src/mock/taskMonitor'
import * as visit from '../src/mock/visit'

type Row = Record<string, any>

const failures: string[] = []
const report: Array<{ module: string; count: number; minimum: number }> = []

function listFrom(result: any): Row[] {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.list)) return result.list
  if (Array.isArray(result?.data?.list)) return result.data.list
  return []
}

function flattenTree(list: Row[]): Row[] {
  return list.flatMap((row) => [
    row,
    ...flattenTree(Array.isArray(row.children) ? row.children : [])
  ])
}

function uniqueById(lists: Row[][]): Row[] {
  return [...new Map(lists.flat().map((row) => [row.id, row])).values()]
}

function expectMinimum(module: string, list: Row[], minimum: number) {
  report.push({ module, count: list.length, minimum })
  if (list.length < minimum) {
    failures.push(`${module} 数据量不足：实际 ${list.length}，至少需要 ${minimum}`)
  }
}

function countValues(list: Row[], field: string) {
  const counts = new Map<any, number>()
  for (const row of list) {
    const value = row[field]
    counts.set(value, (counts.get(value) || 0) + 1)
  }
  return counts
}

function expectValues(
  module: string,
  list: Row[],
  field: string,
  expectedValues: readonly any[],
  minimumPerValue = 2
) {
  const counts = countValues(list, field)
  for (const value of expectedValues) {
    const count = counts.get(value) || 0
    if (count < minimumPerValue) {
      failures.push(
        `${module}.${field}=${String(value)} 覆盖不足：实际 ${count}，至少需要 ${minimumPerValue}`
      )
    }
  }
}

function expectNoUnexpectedValues(
  module: string,
  list: Row[],
  field: string,
  expectedValues: readonly any[]
) {
  const expected = new Set(expectedValues)
  const unexpected = [...countValues(list, field).keys()].filter(
    (value) => value !== null && value !== undefined && !expected.has(value)
  )
  if (unexpected.length) {
    failures.push(`${module}.${field} 存在页面枚举之外的值：${unexpected.join('、')}`)
  }
}

function readAuthProfileCount() {
  const source = readFileSync(resolve(process.cwd(), 'src/mock/auth.ts'), 'utf8')
  const userSection = source.split('export function mockLogin')[0]
  return userSection.match(/^ {4}username:/gm)?.length || 0
}

const customers = listFrom(customer.getCustomerListMock({ page: 1, pageSize: 999 }))
const opportunities = listFrom(opportunity.getOpportunityListMock({ page: 1, pageSize: 999 }))
const crawlerAuditOpportunities = listFrom(
  opportunity.getCrawlerAuditListMock({ page: 1, pageSize: 999 })
)
const invalidOpportunities = listFrom(opportunity.getInvalidListMock({ page: 1, pageSize: 999 }))
const seaPoolOpportunities = listFrom(opportunity.getSeaPoolListMock({ page: 1, pageSize: 999 }))
const allOpportunities = uniqueById([
  opportunities,
  crawlerAuditOpportunities,
  invalidOpportunities,
  seaPoolOpportunities
])
const biddings = listFrom(bidding.getBiddingListMock({ page: 1, pageSize: 999 }))
const materials = listFrom(bidding.getMaterialListMock({ page: 1, pageSize: 999 }))
const fees = listFrom(biddingFee.getFeeListMock({ page: 1, pageSize: 999 }))
const seals = listFrom(biddingFee.getSealListMock({ page: 1, pageSize: 999 }))
const challenges = listFrom(biddingReview.getChallengeListMock({ page: 1, pageSize: 999 }))
const reviews = listFrom(biddingReview.getReviewListMock({ page: 1, pageSize: 999 }))
const contracts = listFrom(contract.getContractListMock({ page: 1, pageSize: 999 }))
const archives = listFrom(contractFlow.getArchiveListMock({ page: 1, pageSize: 999 }))
const renewals = listFrom(contractFlow.getRenewalListMock({ page: 1, pageSize: 999 }))
const crawlerPlatforms = listFrom(
  crawlerConfig.getCrawlerPlatformListMock({ page: 1, pageSize: 999 })
)
const departments = flattenTree(
  listFrom(organization.getDepartmentListMock({ page: 1, pageSize: 999 }))
)
const users = listFrom(organization.getUserListMock({ page: 1, pageSize: 999 }))
const roles = listFrom(permission.getRoleListMock({ page: 1, pageSize: 999 }))
const menus = flattenTree(listFrom(permission.getMenuListMock()))
const positions = listFrom(position.getPositionListMock({ page: 1, pageSize: 999 }))
const taskLogs = listFrom(taskMonitor.getTaskLogsMock({ page: 1, pageSize: 999 }))
const failedTasks = listFrom(taskMonitor.getFailedTasksMock())
const visits = listFrom(visit.getVisitListMock({ page: 1, pageSize: 999 }))

expectMinimum('认证账号', Array.from({ length: readAuthProfileCount() }), 8)
expectMinimum('客户档案', customers, 45)
expectMinimum('商机主列表', opportunities, 40)
expectMinimum('商机全部场景', allOpportunities, 50)
expectMinimum('爬虫商机审核', crawlerAuditOpportunities, 10)
expectMinimum('无效商机池', invalidOpportunities, 8)
expectMinimum('商机公海池', seaPoolOpportunities, 10)
expectMinimum('招投标项目', biddings, 45)
expectMinimum('标书材料', materials, 30)
expectMinimum('投标费用', fees, 45)
expectMinimum('用印申请', seals, 24)
expectMinimum('开标质疑', challenges, 20)
expectMinimum('投标复盘', reviews, 18)
expectMinimum('合同', contracts, 45)
expectMinimum('合同归档', archives, 18)
expectMinimum('合同续签顺延', renewals, 18)
expectMinimum('爬虫平台', crawlerPlatforms, 24)
expectMinimum('字典分类', dictionary.mockDictDefinitions, 15)
expectMinimum('字典项', dictionary.mockDictItems, 60)
expectMinimum('字典映射', dictionary.mockDictMappings, 8)
expectMinimum('企业基础信息', enterpriseCredit.mockCreditBasics, 35)
expectMinimum('企业财务信息', enterpriseCredit.mockCreditFinances, 15)
expectMinimum('企业社保信息', enterpriseCredit.mockCreditSocials, 15)
expectMinimum('企业证照', enterpriseCredit.mockCreditLicenses, 30)
expectMinimum('企业人员证书', enterpriseCredit.mockCreditPersonnel, 30)
expectMinimum('企业业绩合同', enterpriseCredit.mockCreditPerformances, 30)
expectMinimum('部门', departments, 18)
expectMinimum('用户', users, 24)
expectMinimum('角色', roles, 15)
expectMinimum('菜单', menus, 30)
expectMinimum('岗位', positions, 16)
expectMinimum('任务日志', taskLogs, 30)
expectMinimum('失败任务', failedTasks, 10)
expectMinimum('拜访记录', visits, 30)

expectValues('客户档案', customers, 'customerStatus', [1, 2, 3, 4], 3)
expectValues('客户档案', customers, 'source', [1, 2, 3, 4], 3)
expectValues('客户档案', customers, 'scale', ['大型', '中型', '小型', '微型'], 3)

expectValues('商机主列表', opportunities, 'stage', [1, 2, 3, 4, 5, 6, 7], 3)
expectNoUnexpectedValues('商机主列表', opportunities, 'stage', [1, 2, 3, 4, 5, 6, 7])
expectValues('商机全部场景', allOpportunities, 'source', [1, 2, 3], 3)
expectValues('商机全部场景', allOpportunities, 'auditStatus', [1, 2, 3], 3)

expectValues('招投标项目', biddings, 'stage', [1, 2, 3, 4, 5], 3)
expectNoUnexpectedValues('招投标项目', biddings, 'stage', [1, 2, 3, 4, 5])
expectValues('招投标项目', biddings, 'result', [1, 2, 3, 4], 3)
expectValues('招投标项目', biddings, 'createType', ['独立新建', '商机转化'], 3)

expectValues(
  '投标费用',
  fees,
  'feeType',
  ['招标文件费', '投标保证金', '招标代理费', '履约保证金'],
  3
)
expectValues('投标费用', fees, 'status', ['待缴纳', '已缴纳', '待回款', '已回款', '已核销'], 3)
expectValues('用印申请', seals, 'status', ['审批中', '已通过', '已驳回'], 3)
expectValues('开标质疑', challenges, 'status', ['待审核', '已回复', '已关闭'], 3)
expectValues('投标复盘', reviews, 'reviewType', ['中标复盘', '未中标复盘'], 3)
expectValues('投标复盘', reviews, 'status', ['待复盘', '复盘中', '已完成'], 3)

expectValues('合同', contracts, 'contractType', [1, 2, 3, 4, 5, 6, 7], 2)
expectValues('合同', contracts, 'status', ['草稿', '审批中', '已生效', '已到期', '已终止'], 3)
expectValues('合同', contracts, 'archiveStatus', ['待归档', '已归档'], 3)
expectValues('合同归档', archives, 'status', ['待归档', '已归档'], 3)
expectValues('合同续签顺延', renewals, 'renewType', ['续签', '顺延'], 3)
expectValues('合同续签顺延', renewals, 'status', ['审批中', '审批通过', '已驳回'], 3)

expectValues('爬虫平台', crawlerPlatforms, 'frequency', ['daily', 'weekly'], 3)
expectValues('爬虫平台', crawlerPlatforms, 'status', [0, 1], 3)
expectValues('字典分类', dictionary.mockDictDefinitions, 'status', [0, 1], 2)
expectValues('角色', roles, 'status', [0, 1], 3)
expectValues('岗位', positions, 'status', [0, 1], 3)
expectValues('任务日志', taskLogs, 'result', ['成功', '失败'], 5)
expectValues('拜访记录', visits, 'status', ['计划中', '已完成', '已取消'], 4)
expectValues('拜访记录', visits, 'periodType', ['周', '月', '季度'], 2)

const mockSourceFiles = [
  'auth.ts',
  'bidding.ts',
  'biddingFee.ts',
  'biddingReview.ts',
  'contract.ts',
  'contractFlow.ts',
  'crawlerConfig.ts',
  'customer.ts',
  'dictionary.ts',
  'enterpriseCredit.ts',
  'opportunity.ts',
  'organization.ts',
  'permission.ts',
  'position.ts',
  'taskMonitor.ts',
  'visit.ts'
]

for (const file of mockSourceFiles) {
  const source = readFileSync(resolve(process.cwd(), 'src/mock', file), 'utf8')
  if (source.includes('Math.random(')) {
    failures.push(`${file} 包含 Math.random()，Mock 演示数据必须固定可复现`)
  }
}

console.table(report)

if (failures.length) {
  console.error(`\nMock 数据覆盖校验失败，共 ${failures.length} 项：`)
  failures.forEach((failure, index) => console.error(`${index + 1}. ${failure}`))
  process.exitCode = 1
} else {
  console.log('\nMock 数据覆盖校验通过：数据量、状态、类型和稳定性均满足要求。')
}
