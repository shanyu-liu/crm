// @ts-nocheck
/**
 * 线索分配规则 Mock（合同到期 / 投标未中标等系统衍生线索，以及审核标记有效的爬虫线索）
 * 线索阶段尚无客户（客户单位选填、转商机时才必填），故只按地域分配，不提供规则类型切换；
 * 「客户单位」不参与分配判定。爬虫线索不再单独配置规则，与其余线索共用本规则及轮流计数。
 * 数据结构：enabled 是否启用 / regionAssignments 地域→人员映射 / remark 说明
 */

import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import {
  createRegionAssignRule,
  regionRuleBaseline,
  REGION_RULE_FIELD_LABELS,
  REGION_RULE_ENUM_MAPS
} from './regionAssignRule'

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields('clueAssignRule', REGION_RULE_FIELD_LABELS, {
  enumMaps: REGION_RULE_ENUM_MAPS
})

const clueRule = createRegionAssignRule({
  entityType: 'clueAssignRule',
  ruleName: '线索分配规则',
  // 种子沿用拆分前商机/线索共用规则的地域映射：clue.seed 的分配结果注释按此口径书写；
  // 上海、浙江两组由原爬虫线索分配规则并入（江苏保留本规则原配置）
  seed: {
    enabled: true,
    regionAssignments: [
      { regionPaths: [['江苏省']], userIds: [3, 4] },
      { regionPaths: [['广东省', '广州市']], userIds: [5] },
      { regionPaths: [['北京市']], userIds: [6, 7] },
      { regionPaths: [['上海市']], userIds: [4] },
      { regionPaths: [['浙江省']], userIds: [5, 6] }
    ],
    remark: '线索按地域分配'
  }
})

registerAuditBaseline('clueAssignRule', {
  records: clueRule.baselineRecords,
  ...regionRuleBaseline('线索分配规则')
})

/** 获取线索分配规则配置 */
export const getClueAssignConfigMock = clueRule.getConfig

/** 保存线索分配规则配置 */
export const saveClueAssignConfigMock = clueRule.saveConfig

/**
 * 按线索规则匹配负责人
 * @param {string[]} regionPath 线索地区路径
 * @returns {{ownerId:number, ownerName:string}|null} 命中返回负责人，否则 null
 */
export const matchClueRegionOwner = clueRule.matchOwner

/** 推荐负责人只读预览：与 matchClueRegionOwner 同口径，不推进轮流计数 */
export const previewClueRegionOwner = clueRule.previewOwner
