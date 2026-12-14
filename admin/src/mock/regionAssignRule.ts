// @ts-nocheck
/**
 * 「仅按地域」分配规则单例工厂
 * 规则结构：enabled / regionAssignments / remark；种子、审计实体与日志名称由调用方传入。
 * 现仅线索分配规则一份实例（爬虫线索已并入，与其余线索共用规则及轮流计数）；
 * 商机负责人不再由自动规则分配。
 */

import { getUserNameByIdMock, isUserActiveMock } from './organization'
import { recordUpdate } from './auditLog'
import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'

/** 单例配置固定 entityId：全系统仅一份规则，无业务主键 */
const RULE_ENTITY_ID = 1

/** 基线时间用模块常量：单例无 createTime，取系统投产时间表达「初始配置」 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

/**
 * 把地域→人员映射转成可读串，形如「江苏省，上海市→王五；浙江省/杭州市→赵六、孙七」。
 * 必须自己转：regionAssignments 是对象数组，formatAuditValue 只对「带枚举映射的数组」和
 * 「纯量数组」做顿号拼接，对象数组会落到 JSON 序列化分支，日志里全是花括号引号噪声。
 *
 * 两层分隔符不可复用：`/` 只拼单条路径内的省市层级，多条路径用 `，`。两层若都用 `/`，
 * [['江苏省'],['上海市']]（两省全境）与 [['江苏省','上海市']]（一条两级路径）会序列化成
 * 同一个串，而两者的前缀匹配语义完全不同 —— 改配置时 diffFields 比不出变化，等于改了不记。
 */
export function describeRegionAssignments(assignments) {
  const rows = Array.isArray(assignments) ? assignments : []
  if (rows.length === 0) return '空'
  return rows
    .map((row) => {
      const regions = (row.regionPaths || []).map((p) => (p || []).join('/')).join('，')
      // 人员已停用/删除时名字查不到，回落成「用户4」而不是裸数字，否则日志里分不清人名与编号
      const users = (row.userIds || []).map(
        (uid) => getUserNameByIdMock(Number(uid)) || `用户${uid}`
      )
      return `${regions || '未设地域'}→${users.length ? users.join('、') : '未设人员'}`
    })
    .join('；')
}

/** 审计字段中文名（各模块以字面量 entityType 调 registerEntityFields 登记，供守卫静态扫描） */
export const REGION_RULE_FIELD_LABELS = {
  enabled: '启用自动分配',
  regionAssignments: '地域人员配置',
  remark: '规则说明'
}

/** 布尔字段必须给映射，否则日志里记成 true → false（与 dictLinkageRule 口径一致） */
export const REGION_RULE_ENUM_MAPS = { enabled: { true: '启用', false: '停用' } }

/**
 * 基线派生的公共字段：单例只有一条「初始配置」记录，无后续动作链可反推（改动都有真实日志）
 * @param {string} ruleName 日志里的规则名称
 */
export function regionRuleBaseline(ruleName) {
  return {
    id: () => RULE_ENTITY_ID,
    name: () => ruleName,
    time: () => RULE_INIT_TIME,
    fallbackOperator: '系统',
    summary: () => `初始配置${ruleName}`,
    createMethod: () => '系统初始化'
  }
}

/**
 * 按地域挑负责人（线索 / 爬虫线索两份规则共用，口径一致；商机已不走自动分配规则）
 * 配置行任一路径是目标地区的前缀即命中（省级命中该省任意市，市级需精确到市）；
 * 多个目标地区、多条配置都命中时取路径最长（最精确）的一条，同长取先出现的——
 * 否则「江苏省→A」排在「江苏省/南京市→B」前面时，南京永远派给 A，市级配置成了死配置。
 * 命中条目多人时按轮流计数器取一人，已停用/已删除人员跳过；全员不可用视为未命中。
 * @param {object[]} assignments 地域人员映射 [{ regionPaths, userIds }]
 * @param {string[][]} regions 目标地区路径（线索只有一条，商机可有多条服务/项目地点）
 * @param {object} rotationCounter 轮流计数器（各规则各自一份）
 * @param {boolean} [peek=false] 只读预览：返回下一位会派到的人，但不推进计数器
 *   （推荐负责人预填用；推进的话每打开一次分配弹窗都会改变后续自动分配的结果）
 * @returns {{ownerId:number, ownerName:string}|null}
 */
export function pickRegionOwner(assignments, regions, rotationCounter, peek = false) {
  const best = findBestRegionRule(assignments, regions)
  if (!best) return null
  // 只在可用人员间轮流：停用/删除的人不再接单，否则挂到无效负责人上
  const active = best.rule.userIds.map(Number).filter((uid) => isUserActiveMock(uid))
  if (!active.length) return null
  // 同地域多人时轮流分配，计数按命中的具体地域路径
  const key = best.rulePath.join('/')
  const idx = (rotationCounter[key] || 0) % active.length
  if (!peek) rotationCounter[key] = (rotationCounter[key] || 0) + 1
  const ownerId = active[idx]
  return { ownerId, ownerName: getUserNameByIdMock(ownerId) }
}

/**
 * 命中行的启用人员：与 pickRegionOwner 同一匹配口径（取最精确一行、跳过停用人员），不看轮流计数
 * @param {object[]} assignments 地域人员映射 [{ regionPaths, userIds }]
 * @param {string[][]} regions 目标地区路径
 * @returns {number[]} 未命中返回空数组
 */
export function regionRuleActiveUserIds(assignments, regions) {
  const best = findBestRegionRule(assignments, regions)
  return best ? best.rule.userIds.map(Number).filter((uid) => isUserActiveMock(uid)) : []
}

/**
 * 找出命中的最精确配置行（pickRegionOwner 注释所述的前缀匹配与取最长规则）
 * @returns {{ rule: object, rulePath: string[] } | null}
 */
function findBestRegionRule(assignments, regions) {
  let best = null
  for (const region of regions || []) {
    if (!Array.isArray(region) || region.length === 0) continue
    for (const rule of assignments || []) {
      const rulePaths = rule.regionPaths || []
      if (rulePaths.length === 0 || !rule.userIds || rule.userIds.length === 0) continue
      for (const rulePath of rulePaths) {
        if (!rulePath || rulePath.length === 0) continue
        const isPrefix =
          rulePath.length <= region.length && rulePath.every((v, i) => v === region[i])
        if (isPrefix && (!best || rulePath.length > best.rulePath.length)) {
          best = { rule, rulePath }
        }
      }
    }
  }
  return best
}

/**
 * 请求体结构校验并规范化：坏数据直接拒绝，不落库，也就不会参与下一次放行计算
 * @param {unknown} raw 前端提交的 regionAssignments
 * @returns {{ regionPaths: string[][], userIds: number[] }[]}
 */
function normalizeAssignments(raw) {
  if (!Array.isArray(raw)) throw new Error('地域人员配置格式不正确，应为地域组列表')
  const rows = raw.map((row, index) => {
    const n = index + 1
    if (!row || typeof row !== 'object') throw new Error(`第 ${n} 个地域组格式不正确`)
    const { regionPaths, userIds } = row
    const pathsOk =
      Array.isArray(regionPaths) &&
      regionPaths.every(
        (path) =>
          Array.isArray(path) && path.length > 0 && path.every((v) => typeof v === 'string' && v)
      )
    if (!pathsOk) throw new Error(`第 ${n} 个地域组的地域格式不正确`)
    const idsOk =
      Array.isArray(userIds) &&
      userIds.every(
        (id) =>
          (typeof id === 'number' || typeof id === 'string') &&
          Number.isInteger(Number(id)) &&
          Number(id) > 0
      )
    if (!idsOk) throw new Error(`第 ${n} 个地域组的人员格式不正确`)
    // 与前端 validateAssignment 同口径：非空、组内人员不重复、地域真实存在
    if (!regionPaths.length || !userIds.length) throw new Error(`第 ${n} 个地域组缺少地域或人员`)
    const ids = userIds.map(Number)
    if (new Set(ids).size !== ids.length) throw new Error(`第 ${n} 个地域组的人员不可重复`)
    const badPath = regionPaths.find((path) => !isKnownRegionPath(path))
    if (badPath) throw new Error(`第 ${n} 个地域组的地域「${badPath.join('/')}」不存在`)
    return { regionPaths: regionPaths.map((path) => [...path]), userIds: ids }
  })
  // 组内、组间路径不得相同或上下级重叠：存下的配置无重叠组，按路径覆盖放行才严谨
  const seen = []
  for (const [index, row] of rows.entries()) {
    for (const path of row.regionPaths) {
      if (seen.some((used) => isRegionOverlap(path, used))) {
        throw new Error(`第 ${index + 1} 个地域组的地域「${path.join('/')}」重复或重叠`)
      }
      seen.push(path)
    }
  }
  return rows
}

/** 路径为「省」或「省/市」，且市属于该省（直辖市只有一级） */
function isKnownRegionPath(path) {
  if (path.length > 2) return false
  const province = CHINA_REGIONS.find((node) => node.value === path[0])
  if (!province) return false
  if (path.length === 1) return true
  return (province.children || []).some(
    (child) => (typeof child === 'string' ? child : child?.value) === path[1]
  )
}

/** 两条路径相同或互为上下级（与前端 isRegionConflict 同口径） */
function isRegionOverlap(a, b) {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return short.length > 0 && short.every((v, i) => v === long[i])
}

/** savedPath 与 path 相同，或是 path 的上级地域时，path 在 savedPath 的负责范围内 */
function isPathCovered(path, savedPath) {
  return (
    savedPath.length > 0 &&
    savedPath.length <= path.length &&
    savedPath.every((v, i) => v === path[i])
  )
}

/**
 * 已保存配置里本来就负责该地域组全部地域的人员（与前端 regionAssignmentDraft.retainedUserIds 同口径）
 * 每条路径都要被某个含该人员的已保存组覆盖：缩小范围放行；扩大范围、并组、分两次挪人都不放行
 */
function retainedUserIds(row, savedRows) {
  if (!row.regionPaths.length) return new Set()
  const ids = (saved) => (saved.userIds || []).map(Number)
  const candidates = new Set(savedRows.flatMap(ids))
  return new Set(
    [...candidates].filter((id) =>
      row.regionPaths.every((path) =>
        savedRows.some(
          (saved) =>
            ids(saved).includes(id) &&
            (saved.regionPaths || []).some((savedPath) => isPathCovered(path, savedPath || []))
        )
      )
    )
  )
}

/**
 * 创建一份「仅按地域」分配规则单例
 * 审计字段与基线登记不在此做：守卫 check-audit-entries 按字面量 entityType 静态扫描
 * registerEntityFields / registerAuditBaseline，必须由各模块自己写成字面量调用。
 * @param {object} opts
 * @param {string} opts.entityType 审计实体类型（须已登记进 config/auditEntities.ts）
 * @param {string} opts.ruleName 日志里的规则名称
 * @param {object} opts.seed 初始配置 { enabled, regionAssignments, remark }
 * @returns {{ config, baselineRecords, getConfig, saveConfig, matchOwner, previewOwner }} baselineRecords 供基线 records 使用
 */
export function createRegionAssignRule({ entityType, ruleName, seed }) {
  const config = { ...seed }
  // 「初始配置」基线须定格在种子：直接引用 config 会随保存变化，日志里的初始配置就成了当前配置
  const initial = JSON.parse(JSON.stringify(seed))
  // 按地域轮流分配的计数器：key 为命中地域串，value 为已分配次数（各规则独立）
  const rotationCounter = {}

  /** 摊平成审计可比对的纯量结构：对象数组先转可读串，避免日志出现 [object Object] */
  const toAuditShape = (c) => ({
    enabled: c.enabled,
    regionAssignments: describeRegionAssignments(c.regionAssignments),
    remark: c.remark
  })

  return {
    config,
    /** 基线快照记录：已转可读串，否则 snapshotFields 直接序列化对象数组，日志里全是 JSON */
    baselineRecords: () => [toAuditShape(initial)],
    // 深拷贝地域组：调用方拿到的副本改了也不影响单例（浅拷贝会把内部数组引用暴露出去）
    getConfig: () => ({
      ...config,
      regionAssignments: JSON.parse(JSON.stringify(config.regionAssignments ?? []))
    }),
    saveConfig(rawData) {
      const data = rawData && typeof rawData === 'object' ? rawData : {}
      if (data.enabled != null && typeof data.enabled !== 'boolean') {
        throw new Error('启用状态格式不正确，应为布尔值')
      }
      // 未传地域配置时沿用当前配置（只改启用/说明）；传了先做结构校验并规范化
      const assignments =
        data.regionAssignments == null
          ? config.regionAssignments
          : normalizeAssignments(data.regionAssignments)
      // 按路径覆盖放行：本来就负责这些地域的停用/已删除人员放行（分配时自动跳过，员工离职后仍能停用规则、改说明）；
      // 新加入、扩大到新地域、挪到别组的停用人员和不存在的人员一律拒绝
      const staleHint = '；如未新加该人员，可能是配置已被他人修改，请刷新后重试'
      for (const row of assignments) {
        const retained = retainedUserIds(row, config.regionAssignments)
        const region = row.regionPaths.map((path) => path.join('/')).join('、')
        for (const id of row.userIds.map(Number)) {
          if (retained.has(id) || isUserActiveMock(id)) continue
          const name = getUserNameByIdMock(id)
          throw new Error(
            name
              ? `地域「${region}」的人员「${name}」已停用，不能新加入分配${staleHint}`
              : `地域「${region}」的人员 ID ${id} 不存在，不能新加入分配${staleHint}`
          )
        }
      }
      // 改动前快照必须在赋值之前取：单例是同一对象引用，赋值后再取就拿不到旧值了
      const before = toAuditShape(config)
      config.enabled = data.enabled ?? config.enabled
      config.regionAssignments = assignments
      config.remark = data.remark ?? config.remark
      // 记录字段级前后对比；用户点了保存就留痕，无实际变化时记「保存（内容无变化）」
      recordUpdate(entityType, RULE_ENTITY_ID, ruleName, before, toAuditShape(config))
      return true
    },
    /**
     * 按地域匹配负责人（取最精确行、跳过停用人员，见 pickRegionOwner）
     * 未启用/未命中/无地区返回 null。
     * @param {string[]} regionPath 线索地区路径
     */
    matchOwner(regionPath) {
      if (!config.enabled) return null
      const region = Array.isArray(regionPath) ? regionPath : []
      if (!region.length) return null
      return pickRegionOwner(config.regionAssignments, [region], rotationCounter)
    },
    /**
     * 推荐负责人只读预览：与 matchOwner 同一匹配口径，返回下一位会派到的人，不推进轮流计数器
     * @param {string[]} regionPath 线索地区路径
     */
    previewOwner(regionPath) {
      if (!config.enabled) return null
      const region = Array.isArray(regionPath) ? regionPath : []
      if (!region.length) return null
      return pickRegionOwner(config.regionAssignments, [region], rotationCounter, true)
    }
  }
}
