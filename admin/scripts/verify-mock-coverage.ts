import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
// 被测模块必须先加载 barrel 再动态导入：静态 import 会打乱 ESM 求值顺序，
// 伪造出 mockBiddings 之类的 TDZ（与 probe/entry.ts 的约束一致）
await import('../src/mock/index')
const bidding = await import('../src/mock/bidding')
const biddingMaterial = await import('../src/mock/biddingMaterial')
const biddingFee = await import('../src/mock/biddingFee')
const biddingReview = await import('../src/mock/biddingReview')
const contract = await import('../src/mock/contract')
const contractFlow = await import('../src/mock/contractFlow')
const crawlerConfig = await import('../src/mock/crawlerConfig')
const clue = await import('../src/mock/clue')
const customer = await import('../src/mock/customer')
const dictionary = await import('../src/mock/dictionary')
const dictCrud = await import('../src/mock/dict/itemMappingCrud')
const enterpriseCredit = await import('../src/mock/enterpriseCredit')
const opportunity = await import('../src/mock/opportunity')
const organization = await import('../src/mock/organization')
const permission = await import('../src/mock/permission')
const position = await import('../src/mock/position')
const visit = await import('../src/mock/visit')
const { auditMockRelations } = await import('../src/mock/mockRelationsAudit')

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
  clue.getClueCrawlerAuditListMock({ page: 1, pageSize: 999 })
)
const invalidOpportunities = listFrom(
  opportunity.getVoidOpportunityListMock({ page: 1, pageSize: 999 })
)
const seaPoolOpportunities = listFrom(opportunity.getSeaPoolListMock({ page: 1, pageSize: 999 }))
const allOpportunities = uniqueById([
  opportunities,
  crawlerAuditOpportunities,
  invalidOpportunities,
  seaPoolOpportunities
])
const biddings = listFrom(bidding.getBiddingListMock({ page: 1, pageSize: 999 }))
const materials = listFrom(biddingMaterial.getMaterialListMock({ page: 1, pageSize: 999 }))
const fees = listFrom(biddingFee.getFeeListMock({ page: 1, pageSize: 999 }))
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
expectMinimum('开标质疑', challenges, 20)
expectMinimum('投标复盘', reviews, 18)
expectMinimum('合同', contracts, 45)
expectMinimum('合同归档', archives, 18)
expectMinimum('合同续签顺延', renewals, 18)
expectMinimum('爬虫平台', crawlerPlatforms, 24)
expectMinimum('字典分类', dictionary.mockDictDefinitions, 15)
// 早期分类字典与枚举映射已整体移除：字典项只剩企业资信证照类型（15 条），映射为空
expectMinimum('字典项', dictCrud.mockDictItems, 15)
expectMinimum('企业基础信息', enterpriseCredit.mockCreditBasics, 35)
expectMinimum('企业证照', enterpriseCredit.mockCreditLicenses, 30)
expectMinimum('部门', departments, 18)
expectMinimum('用户', users, 24)
expectMinimum('角色', roles, 15)
// 菜单树已与路由一一对应（目录 + 页面 + 按钮），节点数远超旧下限，收紧以防整块菜单被误删
expectMinimum('菜单', menus, 50)
expectMinimum('岗位', positions, 16)
expectMinimum('拜访记录', visits, 30)

// 客户状态已迁移为只有 1/2 两个值；scale 字段已从客户档案移除
expectValues('客户档案', customers, 'customerStatus', [1, 2], 3)
expectValues('客户档案', customers, 'source', [1, 2, 3, 4], 3)

expectValues('商机主列表', opportunities, 'stage', [1, 2, 3, 4, 5, 6, 7], 3)
expectNoUnexpectedValues('商机主列表', opportunities, 'stage', [1, 2, 3, 4, 5, 6, 7])
// 商机来源数值枚举现为 1/3/4/5，2 已不再使用（爬虫来源以平台名称字符串存放）
expectValues('商机全部场景', allOpportunities, 'source', [1, 3, 4, 5], 3)
expectValues('商机全部场景', allOpportunities, 'auditStatus', [1, 2, 3], 3)

// 招投标只保留两类状态：立项审批状态 approvalStatus 与投标结果 bidResult（空串=未出结果）；
// 作废由独立布尔 voided 表示，作废项目不进入默认列表，故不在覆盖要求内
const BIDDING_APPROVAL_STATUSES = ['待提交', '已提交', '审批中', '审批通过', '已驳回']
const BIDDING_RESULTS = ['已中标', '未中标', '已流标', '已废标', '']
expectValues('招投标项目', biddings, 'approvalStatus', BIDDING_APPROVAL_STATUSES, 1)
expectNoUnexpectedValues('招投标项目', biddings, 'approvalStatus', BIDDING_APPROVAL_STATUSES)
expectValues('招投标项目', biddings, 'bidResult', BIDDING_RESULTS, 3)
expectNoUnexpectedValues('招投标项目', biddings, 'bidResult', BIDDING_RESULTS)
expectValues('招投标项目', biddings, 'createType', ['独立新建', '商机转化'], 3)

expectValues(
  '投标费用',
  fees,
  'feeType',
  ['招标文件费', '投标保证金', '招标代理费', '履约保证金'],
  3
)
// 费用状态枚举见 api/biddingFee.ts：已缴纳/履约中/已申请延期/已回款/已核销/已逾期（「待缴纳」「待回款」已取消）
expectValues('投标费用', fees, 'status', ['已缴纳', '履约中', '已回款', '已核销', '已逾期'], 3)
expectValues('开标质疑', challenges, 'status', ['待审核', '已回复', '已关闭'], 3)
expectValues('投标复盘', reviews, 'reviewType', ['中标复盘', '未中标复盘'], 3)
for (const row of reviews) {
  if ('status' in row || 'planEndDate' in row) {
    failures.push(`投标复盘#${row.id} 仍包含已移除的复盘状态或计划完成日期`)
  }
}

// 合同类型与状态均为中文字符串枚举，权威来源 src/config/contractRules.ts（CONTRACT_TYPES / CONTRACT_STATUSES）
expectValues(
  '合同',
  contracts,
  'contractType',
  ['单项合同', '框架合同', '子合同', '订单', '备忘录', '附件', '增补'],
  2
)
expectValues(
  '合同',
  contracts,
  'status',
  [
    '未提交',
    '已提交',
    '审批中',
    '审批通过',
    '扫描件已归档',
    '已驳回',
    '流程作废',
    '合同作废',
    '合同终止'
  ],
  3
)
expectValues('合同', contracts, 'archiveStatus', ['待归档', '已归档'], 3)
// 合同归档列表的 status 是归档审批结果（已通过/审批中），不再是「待归档/已归档」
expectValues('合同归档', archives, 'status', ['已通过', '审批中'], 3)
expectValues('合同续签顺延', renewals, 'renewType', ['续签', '顺延'], 3)
expectValues('合同续签顺延', renewals, 'status', ['审批中', '审批通过', '已驳回'], 3)

expectValues('爬虫平台', crawlerPlatforms, 'frequency', ['daily', 'weekly'], 3)
expectValues('爬虫平台', crawlerPlatforms, 'status', [0, 1], 3)
// 字典分类当前全部为启用（status=1），没有停用样例，此处只要求启用态覆盖
expectValues('字典分类', dictionary.mockDictDefinitions, 'status', [1], 2)
expectValues('角色', roles, 'status', [0, 1], 3)
expectValues('岗位', positions, 'status', [0, 1], 3)
// 拜访记录已没有 status / periodType 字段，改按真实存在的拜访方式校验覆盖
expectValues('拜访记录', visits, 'visitMethod', ['上门拜访', '视频会议', '电话拜访'], 3)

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
  'clue.ts',
  'organization.ts',
  'permission.ts',
  // 角色种子、菜单树、菜单增删改、按钮/接口/字段权限均在 permission/ 子目录，同样要求数据固定可复现
  'permission/access.ts',
  'permission/apiPerms.ts',
  'permission/fieldAccess.ts',
  'permission/menuCrud.ts',
  'permission/menuIdScheme.ts',
  'permission/menus.business.ts',
  'permission/menus.clue.ts',
  'permission/menus.opportunity.ts',
  'permission/menus.system.ts',
  'permission/menus.ts',
  'permission/menuTree.ts',
  'permission/roleFieldPerms.ts',
  'permission/roleGrants.ts',
  'permission/roleSeeds.ts',
  'permission/session.ts',
  'position.ts',
  'visit.ts'
]

for (const file of mockSourceFiles) {
  const source = readFileSync(resolve(process.cwd(), 'src/mock', file), 'utf8')
  if (source.includes('Math.random(')) {
    failures.push(`${file} 包含 Math.random()，Mock 演示数据必须固定可复现`)
  }
}

const relationAudit = auditMockRelations()
for (const error of relationAudit.errors) failures.push(`跨模块关联：${error}`)

console.table(report)

if (failures.length) {
  console.error(`\nMock 数据覆盖校验失败，共 ${failures.length} 项：`)
  failures.forEach((failure, index) => console.error(`${index + 1}. ${failure}`))
  process.exitCode = 1
} else {
  process.stdout.write('\nMock 数据覆盖校验通过：数据量、状态、类型和稳定性均满足要求。\n')
}
