// @ts-nocheck
/**
 * 爬虫线索分配规则 Mock
 * 独立于商机/手工线索共用的分配规则（opportunity.ts 的 mockAssignConfig），
 * 仅供「爬虫线索审核-标记有效」路径按省份/地域自动配人使用。
 * 维度只有「按省份/地域」，无规则类型切换、无客户归属兜底。
 * 数据结构：enabled 是否启用 / regionAssignments 地域→人员映射 / remark 说明
 */

import { getUserNameByIdMock } from './organization'

// 爬虫线索专属分配配置（与商机配置各自独立，互不覆盖）
const mockCrawlerAssignConfig = {
  enabled: true,
  // 按地域：一组地域→人员映射（每行 regionPaths 可含多个省/市，共用同一组人员）
  regionAssignments: [
    { regionPaths: [['江苏省'], ['上海市']], userIds: [4] },
    { regionPaths: [['浙江省']], userIds: [5, 6] }
  ],
  remark: '爬虫线索按省份自动分配'
}

// 按地域轮流分配的计数器：key 为命中地域串，value 为已分配次数（与商机计数器独立）
const crawlerRegionRotationCounter = {}

/** 获取爬虫线索分配规则配置 */
export function getCrawlerAssignConfigMock() {
  return { ...mockCrawlerAssignConfig }
}

/** 保存爬虫线索分配规则配置 */
export function saveCrawlerAssignConfigMock(data) {
  mockCrawlerAssignConfig.enabled = data.enabled ?? mockCrawlerAssignConfig.enabled
  mockCrawlerAssignConfig.regionAssignments =
    data.regionAssignments ?? mockCrawlerAssignConfig.regionAssignments
  mockCrawlerAssignConfig.remark = data.remark ?? mockCrawlerAssignConfig.remark
  return true
}

/**
 * 按爬虫线索专属规则匹配负责人
 * 规则：配置行 regionPaths 中任一路径是线索地区的前缀即命中（省级配置命中该省任意市，市级需精确到市）；
 * 命中条目多人时按轮流计数器取一人。仅读爬虫专属配置，不涉及商机/手工线索规则。
 * @param {string[]} regionPath 线索地区路径
 * @returns {{ownerId:number, ownerName:string}|null} 命中返回负责人，否则 null
 */
export function matchCrawlerClueOwner(regionPath) {
  if (!mockCrawlerAssignConfig.enabled) return null
  const region = Array.isArray(regionPath) ? regionPath : []
  if (!region.length) return null
  const assignments = mockCrawlerAssignConfig.regionAssignments || []
  for (const rule of assignments) {
    const rulePaths = rule.regionPaths || []
    if (rulePaths.length === 0 || !rule.userIds || rule.userIds.length === 0) continue
    // 该行配置的任一地域路径是 region 的前缀即命中
    for (const rulePath of rulePaths) {
      if (!rulePath || rulePath.length === 0) continue
      const isPrefix = rulePath.length <= region.length && rulePath.every((v, i) => v === region[i])
      if (isPrefix) {
        // 同地域多人时轮流分配，计数按命中的具体地域路径
        const key = rulePath.join('/')
        const idx = (crawlerRegionRotationCounter[key] || 0) % rule.userIds.length
        crawlerRegionRotationCounter[key] = (crawlerRegionRotationCounter[key] || 0) + 1
        const ownerId = Number(rule.userIds[idx])
        return { ownerId, ownerName: getUserNameByIdMock(ownerId) || '负责人' }
      }
    }
  }
  return null
}
