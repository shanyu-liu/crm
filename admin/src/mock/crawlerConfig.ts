// @ts-nocheck
/**
 * 爬虫平台配置 Mock 数据
 * 字段：id/name/url/account/password/keywords/frequency/crawlTimes/status/createTime/updateTime
 * - crawlTimes：抓取时间点数组，格式 HH:mm，支持多个同时生效
 * - frequency：daily 每天 / weekly 每周
 * - status：1 启用 0 停用
 * - 列表返回时 password 脱敏为 ****；列表统一返回 { list, pagination }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { nowDateTime } from '@/utils/dataprocess/format'
import { isValidCrawlerUrl, splitCrawlerKeywords } from '@/utils/crawlerPlatform'

// 注册爬虫平台审计字段中文名（password 属敏感信息，不纳入审计差异）
registerEntityFields(
  'crawlerPlatform',
  {
    name: '平台名称',
    customerId: '客户档案 ID',
    customerUnitName: '客户单位',
    url: '平台地址',
    account: '账号',
    keywords: '采集关键词',
    frequency: '采集频率',
    crawlTimes: '采集时间',
    status: '状态'
  },
  {
    enumMaps: {
      status: { 0: '停用', 1: '启用' },
      // 码值与 api/crawlerConfig.ts 的 frequency 注释一致，不映射日志会直出 daily/weekly
      frequency: { daily: '每天', weekly: '每周' }
    }
  }
)

const mockCrawlerPlatforms = [
  {
    id: 1,
    name: '中国招标投标公共服务平台',
    url: 'https://www.cebpubservice.com',
    account: 'mock_account_001',
    password: 'mock_password_001',
    keywords: '智慧城市,数字化平台,大数据',
    frequency: 'daily',
    crawlTimes: ['02:00', '08:00', '14:00'],
    status: 1,
    createTime: '2026-05-10 10:00:00',
    updateTime: '2026-06-20 15:00:00'
  },
  {
    id: 2,
    name: '中国政府采购网',
    url: 'http://www.ccgp.gov.cn',
    account: 'mock_account_002',
    password: 'mock_password_002',
    keywords: '电子政务,信息化,系统集成',
    frequency: 'weekly',
    crawlTimes: ['03:30', '15:30'],
    status: 1,
    createTime: '2026-05-12 09:00:00',
    updateTime: '2026-06-18 11:00:00'
  },
  {
    id: 3,
    name: '江苏省公共资源交易中心',
    url: 'https://www.jszfcg.gov.cn',
    account: 'mock_account_003',
    password: 'mock_password_003',
    keywords: '智慧园区,运维服务',
    frequency: 'daily',
    crawlTimes: ['01:00'],
    status: 0,
    createTime: '2026-05-15 14:00:00',
    updateTime: '2026-06-10 16:00:00'
  },
  {
    id: 4,
    name: '全国公共资源交易平台',
    url: 'https://www.ggzy.gov.cn',
    account: 'mock_account_004',
    password: 'mock_password_004',
    keywords: '电网建设,变电站,输配电工程',
    frequency: 'daily',
    crawlTimes: ['00:30'],
    status: 1,
    createTime: '2026-05-16 10:00:00',
    updateTime: '2026-06-21 09:00:00'
  },
  {
    id: 5,
    name: '国家电网电子商务平台',
    url: 'https://ecp.sgcc.com.cn',
    account: 'mock_account_005',
    password: 'mock_password_005',
    keywords: '智能电表,配电自动化,电力物资',
    frequency: 'weekly',
    crawlTimes: ['04:00'],
    status: 1,
    createTime: '2026-05-18 11:00:00',
    updateTime: '2026-06-22 10:00:00'
  },
  {
    id: 6,
    name: '南方电网供应链统一服务平台',
    url: 'https://www.bidding.csg.cn',
    account: 'mock_account_006',
    password: 'mock_password_006',
    keywords: '电缆采购,箱式变电站,继电保护',
    frequency: 'daily',
    crawlTimes: ['02:30'],
    status: 1,
    createTime: '2026-05-20 09:30:00',
    updateTime: '2026-06-19 14:00:00'
  },
  {
    id: 7,
    name: '中国华能集团招标平台',
    url: 'https://www.chng.com.cn/bidding',
    account: 'mock_account_007',
    password: 'mock_password_007',
    keywords: '火电检修,脱硫脱硝,汽轮机改造',
    frequency: 'weekly',
    crawlTimes: ['05:00'],
    status: 0,
    createTime: '2026-05-22 15:00:00',
    updateTime: '2026-06-15 16:30:00'
  },
  {
    id: 8,
    name: '中国大唐集团电子采购平台',
    url: 'https://www.dtgj.com.cn',
    account: 'mock_account_008',
    password: 'mock_password_008',
    keywords: '风电机组,光伏组件,储能系统',
    frequency: 'daily',
    crawlTimes: ['01:30'],
    status: 1,
    createTime: '2026-05-24 10:00:00',
    updateTime: '2026-06-23 11:00:00'
  },
  {
    id: 9,
    name: '国家能源集团电子商务平台',
    url: 'https://www.spic-ec.com.cn',
    account: 'mock_account_009',
    password: 'mock_password_009',
    keywords: '煤电一体化,输煤系统,除尘设备',
    frequency: 'weekly',
    crawlTimes: ['03:00'],
    status: 0,
    createTime: '2026-05-26 13:00:00',
    updateTime: '2026-06-12 09:30:00'
  },
  {
    id: 10,
    name: '浙江省公共资源交易服务平台',
    url: 'https://zmctc.zjpubservice.com',
    account: 'mock_account_010',
    password: 'mock_password_010',
    keywords: '智慧能源,微电网,充电桩',
    frequency: 'daily',
    crawlTimes: ['02:00'],
    status: 1,
    createTime: '2026-05-28 09:00:00',
    updateTime: '2026-06-24 10:00:00'
  },
  {
    id: 11,
    name: '四川省电子招标投标公共服务平台',
    url: 'https://www.sceptp.gov.cn',
    account: 'mock_account_011',
    password: 'mock_password_011',
    keywords: '水电站,输变电,电力设计',
    frequency: 'weekly',
    crawlTimes: ['04:30'],
    status: 1,
    createTime: '2026-05-30 14:00:00',
    updateTime: '2026-06-25 15:00:00'
  },
  {
    id: 12,
    name: '中国电力企业联合会招标网',
    url: 'https://www.cec-bidding.org.cn',
    account: 'mock_account_012',
    password: 'mock_password_012',
    keywords: '电力试验,继电保护,状态检修',
    frequency: 'daily',
    crawlTimes: ['00:00'],
    status: 0,
    createTime: '2026-06-01 10:30:00',
    updateTime: '2026-06-11 16:00:00'
  },
  {
    id: 13,
    name: '广东省招标投标监管网',
    url: 'https://ggzy.gdggzy.cn',
    account: 'mock_account_013',
    password: 'mock_password_013',
    keywords: '海上风电,升压站,海缆敷设',
    frequency: 'weekly',
    crawlTimes: ['05:30'],
    status: 1,
    createTime: '2026-06-03 09:00:00',
    updateTime: '2026-06-26 11:00:00'
  },
  {
    id: 14,
    name: '山东省公共资源交易中心',
    url: 'https://ggzyjy.shandong.gov.cn',
    account: 'mock_account_014',
    password: 'mock_password_014',
    keywords: '燃气轮机,热电联产,余热回收',
    frequency: 'daily',
    crawlTimes: ['01:00'],
    status: 1,
    createTime: '2026-06-05 13:00:00',
    updateTime: '2026-06-27 09:30:00'
  },
  {
    id: 15,
    name: '中核集团电子采购平台',
    url: 'https://ec.cnnc.com.cn',
    account: 'mock_account_015',
    password: 'mock_password_015',
    keywords: '核电辅助,应急电源,防辐射工程',
    frequency: 'weekly',
    crawlTimes: ['06:00'],
    status: 0,
    createTime: '2026-06-07 10:00:00',
    updateTime: '2026-06-13 15:00:00'
  },
  {
    id: 16,
    name: '中国长江三峡集团招标平台',
    url: 'https://www.ctg-bidding.com',
    account: 'mock_account_016',
    password: 'mock_password_016',
    keywords: '抽水蓄能,水轮发电机,大坝监测',
    frequency: 'daily',
    crawlTimes: ['02:00'],
    status: 1,
    createTime: '2026-06-09 09:00:00',
    updateTime: '2026-06-28 14:00:00'
  },
  {
    id: 17,
    name: '安徽合肥公共资源交易中心',
    url: 'https://ggzy.hefei.gov.cn',
    account: 'mock_account_017',
    password: 'mock_password_017',
    keywords: '配网工程,电力通信,智能运维',
    frequency: 'weekly',
    crawlTimes: ['03:30'],
    status: 0,
    createTime: '2026-06-11 11:00:00',
    updateTime: '2026-06-14 10:00:00'
  },
  {
    id: 18,
    name: '中国能建电子采购交易平台',
    url: 'https://www.ceec-ecp.com',
    account: 'mock_account_018',
    password: 'mock_password_018',
    keywords: '总承包工程,勘察设计,电力施工',
    frequency: 'daily',
    crawlTimes: ['00:30'],
    status: 1,
    createTime: '2026-06-13 10:30:00',
    updateTime: '2026-06-29 16:00:00'
  }
]

const crawlerPlatformScenarios = [
  '华北公共资源交易服务平台',
  '长三角政府采购信息平台',
  '粤港澳工程交易信息网',
  '西部招标采购服务平台',
  '全国能源项目采购平台',
  '城市建设工程招标网'
]

mockCrawlerPlatforms.push(
  ...crawlerPlatformScenarios.map((name, index) => ({
    ...mockCrawlerPlatforms[index],
    id: index + 100,
    name,
    platformCode: `DEMO_CRAWLER_${String(index + 1).padStart(2, '0')}`,
    baseUrl: `https://crawler-${index + 1}.example.com`,
    frequency: index % 2 === 0 ? 'daily' : 'weekly',
    status: index % 3 === 0 ? 0 : 1,
    lastRunTime: `2026-07-${String(index + 4).padStart(2, '0')} 02:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 演示配置使用客户档案主键。公开公告网站的来源名称继续由 name 保留。
const seedCustomerIds = {
  1: 100,
  2: 101,
  3: 119,
  4: 102,
  5: 3,
  6: 10,
  7: 11,
  8: 12,
  9: 103,
  10: 9,
  11: 14,
  12: 28,
  13: 15,
  14: 23,
  15: 104,
  16: 105,
  17: 30,
  18: 106,
  100: 13,
  101: 107,
  102: 18,
  103: 108,
  104: 109,
  105: 110
}
for (const platform of mockCrawlerPlatforms) platform.customerId = seedCustomerIds[platform.id]

// 业务编号补齐（PT-年月-流水-校验位）：须在补种 push 之后执行，否则新 push 的记录拿不到编号
stampBizCode(mockCrawlerPlatforms, 'crawlerPlatform')

let nextPlatformId = 106

// ==================== 工具函数 ====================

/**
 * 平台线索数计数器：由 clue.ts 顶层注入（bindCrawlerClueCounter），本模块不 import clue，避免循环依赖。
 * 未注入时恒为 0
 */
let countCluesByPlatform = (_platformId) => 0
let readCustomerArchive = (_customerId) => undefined

// 客户档案依赖线索种子，注册读取函数可避免在平台初始化时反向加载线索。
export function bindCrawlerCustomerArchive(reader) {
  readCustomerArchive = reader
}

/**
 * 注入「按平台统计爬虫线索数」的计数函数（clue.ts 顶层调用一次）
 * @param counter (platformId) => 该平台抓取的线索数
 */
export function bindCrawlerClueCounter(counter) {
  if (typeof counter === 'function') countCluesByPlatform = counter
}

/**
 * 按编号取平台（线索抓取入库时校验来源平台）
 * @param id 平台编号
 * @returns 平台原始记录，不存在返回 undefined
 */
export function getCrawlerPlatformByIdMock(id) {
  return mockCrawlerPlatforms.find((p) => p.id === Number(id))
}

export function hasCrawlerPlatformForCustomerMock(customerId) {
  return mockCrawlerPlatforms.some((platform) => platform.customerId === Number(customerId))
}

/**
 * 按名称取平台编号：种子线索只写了来源平台名，加载时据此补齐平台编号
 * @param name 平台名称
 * @returns 平台编号，找不到返回 null
 */
export function getCrawlerPlatformIdByNameMock(name) {
  return mockCrawlerPlatforms.find((p) => p.name === name)?.id ?? null
}

/** 平台配置的采集关键词拆成去重列表：分隔符口径与详情展示共用 splitCrawlerKeywords */
function platformKeywords(platform) {
  return splitCrawlerKeywords(platform?.keywords)
}

/**
 * 线索命中的采集关键词：来源平台配置的关键词中，在公告内容里出现的那些
 * @param platformId 来源平台编号
 * @param text 公告内容（线索详情）
 * @returns 命中的关键词列表，平台不存在或无命中返回空数组
 */
export function matchCrawlerKeywordsMock(platformId, text) {
  const platform = getCrawlerPlatformByIdMock(platformId)
  const content = String(text || '')
  return platformKeywords(platform).filter((k) => content.includes(k))
}

/**
 * 某平台配置的采集关键词列表（供演示种子补齐公告内容）
 * @param platformId 来源平台编号
 */
export function getCrawlerPlatformKeywordsMock(platformId) {
  return platformKeywords(getCrawlerPlatformByIdMock(platformId))
}

/** 全部平台配置过的采集关键词（去重，供爬虫线索审核「命中关键词」筛选下拉） */
export function getCrawlerKeywordOptionsMock() {
  return [...new Set(mockCrawlerPlatforms.flatMap(platformKeywords))]
}

/** 列表脱敏：密码统一显示为 ****，不返回明文；线索数按平台编号实时统计 */
function desensitize(item) {
  const customer = item.customerId == null ? undefined : readCustomerArchive(item.customerId)
  return {
    ...item,
    customerUnitName: customer?.name || '',
    customerGrade: customer?.customerGrade || '',
    password: item.password ? '****' : '',
    clueCount: countCluesByPlatform(item.id)
  }
}

/**
 * 客户单位选填：未填返回 null；填写则必须是审批通过的客户档案。
 * 平台 name 在新增、编辑保存时按 platformNameOf 重新记录，不随客户档案改名而变化。
 */
function resolveCrawlerCustomer(id) {
  if (id === undefined || id === null || id === '') return null
  const customer = readCustomerArchive(Number(id))
  if (!customer?.approved) throw new Error('请选择审批通过的客户档案')
  return customer
}

/**
 * 归一化抓取时间为数组：兼容数组入参与历史单值字符串，去空去重
 * @param value 抓取时间入参（数组或单个 HH:mm 字符串）
 */
function normalizeCrawlTimes(value) {
  const arr = Array.isArray(value) ? value : value ? [value] : []
  // 去空去重后按时间升序排列（HH:mm 字典序即时间序）：存储有序，避免顺序变化被误判为审计变更，展示也更直觉
  const cleaned = [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))].sort()
  // 空则回落到默认时间，保证至少有一个生效时间点
  return cleaned.length ? cleaned : ['02:00']
}

/**
 * 平台名称：关联了客户取客户当时的名称，未关联取平台URL（新增、编辑保存时各记录一次）
 * @param customer 已校验的客户档案（未关联为 null）
 * @param url 平台URL
 */
function platformNameOf(customer, url) {
  return customer?.name || String(url ?? '')
}

/**
 * 服务端校验平台URL与抓取关键词（与页面表单、批量导入同口径），返回去掉首尾空白的平台URL
 * @param url 平台URL
 * @param keywords 抓取关键词整段文本
 */
function assertPlatformFields(url, keywords) {
  const trimmed = String(url ?? '').trim()
  if (!trimmed) throw new Error('请输入平台URL')
  if (!isValidCrawlerUrl(trimmed)) throw new Error('请输入合法的URL地址')
  if (!splitCrawlerKeywords(keywords).length) throw new Error('请输入抓取关键词')
  return trimmed
}

// ==================== Mock 函数 ====================

/** 获取爬虫平台配置列表（分页，密码脱敏） */
export function getCrawlerPlatformListMock(params = {}) {
  const {
    code,
    name,
    customerId,
    status,
    account,
    keywords,
    frequency,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params || {}
  let filtered = [...mockCrawlerPlatforms]
  // 平台编号模糊匹配（列表展示编号，数字 id 不再对外暴露）
  if (code) {
    filtered = filtered.filter((p) => matchBizCode(p.code, code))
  }
  if (name) {
    filtered = filtered.filter((p) => readCustomerArchive(p.customerId)?.name.includes(name))
  }
  if (customerId) filtered = filtered.filter((p) => p.customerId === Number(customerId))
  if (status !== undefined && status !== null && status !== '') {
    const statusValue = typeof status === 'string' ? parseInt(status) : status
    filtered = filtered.filter((p) => p.status === statusValue)
  }
  if (account) {
    filtered = filtered.filter((p) => (p.account || '').includes(account))
  }
  if (keywords) {
    filtered = filtered.filter((p) => (p.keywords || '').includes(keywords))
  }
  if (frequency) {
    filtered = filtered.filter((p) => p.frequency === frequency)
  }
  if (startTime) {
    filtered = filtered.filter((p) => p.createTime >= startTime)
  }
  if (endTime) {
    const end = endTime + ' 23:59:59'
    filtered = filtered.filter((p) => p.createTime <= end)
  }
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize)).map(desensitize)
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 获取指定平台登录密码明文（敏感操作，记录查看审计日志） */
export function getCrawlerPlatformPasswordMock(id) {
  const platform = mockCrawlerPlatforms.find((p) => p.id === id)
  if (!platform) throw new Error('平台配置不存在')
  // 查看凭证明文属敏感操作，留痕以备追溯
  recordAudit({
    entityType: 'crawlerPlatform',
    entityId: id,
    entityName: platform.name,
    action: 'action',
    summary: `查看平台「${platform.name}」登录密码明文`
  })
  return { password: platform.password || '' }
}

/** 新增爬虫平台配置 */
export function addCrawlerPlatformMock(data = {}) {
  // 服务端最终防线：平台URL、抓取关键词的必填与格式与页面、导入同口径
  const url = assertPlatformFields(data.url, data.keywords)
  const customer = resolveCrawlerCustomer(data.customerId)
  const now = nowDateTime()
  const id = nextPlatformId++
  const newPlatform = {
    id,
    code: nextBizCode('crawlerPlatform', id, now),
    customerId: customer?.id ?? null,
    // 未关联客户时平台名称回落为平台URL，避免线索来源文案与停用提示出现空名称
    name: platformNameOf(customer, url),
    url,
    account: data.account || '',
    password: data.password || '',
    keywords: data.keywords,
    frequency: data.frequency || 'daily',
    crawlTimes: normalizeCrawlTimes(data.crawlTimes),
    status: data.status ?? 1,
    createTime: now,
    updateTime: now
  }
  mockCrawlerPlatforms.push(newPlatform)
  // 记录新增平台配置操作日志
  recordAudit({
    entityType: 'crawlerPlatform',
    entityId: newPlatform.id,
    entityName: newPlatform.name || newPlatform.url,
    action: 'create',
    summary: `新增爬虫平台「${newPlatform.name || newPlatform.url}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: { ...newPlatform, customerUnitName: customer?.name || '' }
  })
  return desensitize(newPlatform)
}

/** 更新爬虫平台配置（password 为空表示不修改） */
export function updateCrawlerPlatformMock(id, data) {
  const index = mockCrawlerPlatforms.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('平台配置不存在')
  // 剔除不可改写的主键、编号、创建时间，以及列表脱敏时附加的展示字段，避免表单回传列表行时混进存储。
  // name 不可编辑：保存时按 platformNameOf(客户, URL) 重新派生（见下方 rest.name 赋值）
  const {
    password,
    name: _sourceName,
    id: _id,
    code: _code,
    createTime: _createTime,
    customerUnitName: _unitName,
    customerGrade: _grade,
    clueCount: _clueCount,
    ...rest
  } = data || {}
  const current = mockCrawlerPlatforms[index]
  // 未传的字段沿用原值后再校验：部分更新也不能把平台URL、抓取关键词改成空或非法值
  const nextUrl = assertPlatformFields(
    'url' in rest ? rest.url : current.url,
    'keywords' in rest ? rest.keywords : current.keywords
  )
  if ('url' in rest) rest.url = nextUrl
  const customer =
    'customerId' in rest
      ? resolveCrawlerCustomer(rest.customerId)
      : current.customerId == null
        ? null
        : readCustomerArchive(current.customerId)
  if ('customerId' in rest) rest.customerId = customer?.id ?? null
  // crawlTimes 若参与更新，与新增路径保持一致做归一化，避免绕过表单的调用写入空/重复/无序脏数据
  if ('crawlTimes' in rest) rest.crawlTimes = normalizeCrawlTimes(rest.crawlTimes)
  // 编辑客户单位或平台URL后按新增同口径重记平台名称（客户档案改名本身不触发，仍为保存时的名称）
  if ('customerId' in rest || 'url' in rest) {
    rest.name = platformNameOf(customer, 'url' in rest ? nextUrl : current.url)
  }
  const merged = {
    ...current,
    ...rest,
    updateTime: nowDateTime()
  }
  // 密码留空则保留原密码，避免明文被空值覆盖
  if (password) merged.password = password
  // 变更前快照，用于字段级差异（rest 不含 password，不会记录敏感字段）
  const before = { ...mockCrawlerPlatforms[index] }
  mockCrawlerPlatforms[index] = merged
  const { customerId: _customerId, ...changes } = rest
  const customerUnitName =
    merged.customerId == null ? '' : readCustomerArchive(merged.customerId)?.name || ''
  recordUpdate(
    'crawlerPlatform',
    id,
    merged.name || merged.url,
    {
      ...before,
      customerUnitName:
        before.customerId == null ? '' : readCustomerArchive(before.customerId)?.name || ''
    },
    { ...changes, customerUnitName }
  )
  return desensitize(merged)
}

/** 启用/停用爬虫平台配置 */
export function updateCrawlerPlatformStatusMock(id, status) {
  const index = mockCrawlerPlatforms.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('平台配置不存在')
  const newStatus = typeof status === 'string' ? parseInt(status) : status
  // 改写前拷贝，供日志出「状态」前后值
  const before = { ...mockCrawlerPlatforms[index] }
  mockCrawlerPlatforms[index].status = newStatus
  mockCrawlerPlatforms[index].updateTime = nowDateTime()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'crawlerPlatform',
    entityId: id,
    entityName: mockCrawlerPlatforms[index].name,
    action: 'status',
    summary: `平台状态变更为「${newStatus === 1 ? '启用' : '停用'}」`,
    before,
    after: mockCrawlerPlatforms[index]
  })
  return true
}

/** 删除爬虫平台配置（已抓取过线索的禁止删除，只能停用：否则线索失去来源平台） */
export function deleteCrawlerPlatformMock(id) {
  const index = mockCrawlerPlatforms.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('平台配置不存在')
  const removed = mockCrawlerPlatforms[index]
  const clueCount = countCluesByPlatform(removed.id)
  if (clueCount) throw new Error(`该平台已抓取 ${clueCount} 条线索，不能删除，仅可停用`)
  mockCrawlerPlatforms.splice(index, 1)
  // 记录删除平台配置操作日志
  recordAudit({
    entityType: 'crawlerPlatform',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除爬虫平台「${removed.name}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 操作日志基线登记 ====================
// 爬虫平台由管理员配置，无创建人字段
registerAuditBaseline('crawlerPlatform', {
  records: () => mockCrawlerPlatforms,
  id: (p) => p.id,
  name: (p) => p.name,
  time: (p) => p.createTime,
  fallbackOperator: '超级管理员',
  summary: (p, name) => `新增爬虫平台「${name}」`
})
