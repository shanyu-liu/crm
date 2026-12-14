import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import zhMessages from '../locales/langs/zh.json'
import { customerOverviewLocation } from '../config/placementFieldSupport'
import { routeModules } from '../router/modules'
import { resolveOverviewLayout } from '../views/customer-panorama/overviewLayout'
import { mockFieldPlacements } from './dict/fieldPlacements'
import { getDictLocationTreeMock } from './dict/fieldGroups'
import { loc } from './dict/placementCatalog'
import { mockDictDefinitions } from './dictionary'
import {
  addFieldPlacementMock,
  getFieldsByPlacementMock,
  getPlacementCatalogMock,
  updateFieldPlacementMock
} from './dictionaryPlacement'

const positionMenus = {
  '/customer': [
    'customer',
    { archive: 'customer_list', visit: 'visit_record', panorama: 'customer_panorama' }
  ],
  '/clue': [
    'clue',
    {
      list: 'clue_list',
      'crawler-audit': 'clue_crawler_audit',
      'pending-assign': 'clue_pending',
      'sea-pool': 'clue_sea'
    }
  ],
  '/opportunity': [
    'opportunity',
    {
      list: 'opportunity_list',
      'pending-assign': 'opportunity_pending',
      'sea-pool': 'opportunity_sea'
    }
  ],
  '/bidding': [
    'bidding',
    {
      list: 'bidding_list',
      'assign-owner': 'bidding_assign',
      credit: 'bidding_credit',
      material: 'bidding_material',
      fee: 'bidding_fee'
    }
  ],
  '/contract': [
    'contract',
    {
      list: 'contract_list',
      'blank-draft-approval': 'contract_blank_draft_approval',
      archive: 'contract_archive',
      panorama: 'contract_panorama'
    }
  ],
  '/organization-template': [
    'organization',
    { department: 'org_department', user: 'org_user', position: 'org_position' }
  ],
  '/permission-template': ['permission', { role: 'perm_role', menu: 'perm_menu' }],
  '/system-config': [
    'system_config',
    {
      crawler: 'sys_crawler',
      dictionary: 'sys_dict',
      'assign-rule': 'sys_assign_rule',
      'contract-subject': 'sys_contract_subject',
      'bidding-unit-subject': 'sys_bidding_unit_subject',
      'bidding-assign-receiver': 'sys_bidding_assign_receiver',
      'clue-view-scope': 'sys_clue_view_scope',
      'opportunity-view-scope': 'sys_opportunity_view_scope'
    }
  ]
} satisfies Record<string, [string, Record<string, string>]>

const menusWithoutOwnPosition = [
  '/workbench',
  '/bidding/pending-init',
  '/system-config/region-market-manager',
  '/system-config/audit-log',
  '/system-config/expiry-clue-rule',
  '/system-config/bidding-loss-clue-rule',
  '/system-config/stale-lead-release-rule',
  '/system-config/license-expiry-rule',
  '/system-config/bidding-open-remind-rule',
  '/system-config/renewal-window-rule'
]

function chineseMenuTitle(title: string) {
  if (!title.startsWith('menus.')) return title
  let message: unknown = zhMessages
  for (const segment of title.split('.')) {
    assert.ok(message && typeof message === 'object' && segment in message, title)
    message = (message as Record<string, unknown>)[segment]
  }
  assert.equal(typeof message, 'string', title)
  return message as string
}

test('每个可见菜单都已对照字段位置或明确没有独立位置', () => {
  const menuPaths = routeModules
    .filter((route) => !route.meta.isHide)
    .flatMap((route) => [
      route.path,
      ...(route.children ?? [])
        .filter((page) => !page.meta.isHide)
        .map((page) => `${route.path}/${page.path}`)
    ])
  const checkedPaths = Object.entries(positionMenus).flatMap(([path, [, pages]]) => [
    path,
    ...Object.keys(pages).map((pagePath) => `${path}/${pagePath}`)
  ])
  assert.deepEqual([...checkedPaths, ...menusWithoutOwnPosition].sort(), menuPaths.sort())
})

test('客户全景的七项指标和分配规则的三个字段都有真实编排绑定', () => {
  const { tree } = getDictLocationTreeMock(mockDictDefinitions, mockFieldPlacements)
  const overview = {
    menu: 'customer',
    subPage: 'customer_panorama',
    subModule: 'panorama_overview'
  }
  const rule = { menu: 'system_config', subPage: 'sys_assign_rule', subModule: 'rule_basic' }
  const { list: metrics } = getFieldsByPlacementMock(overview)
  const { list: ruleFields } = getFieldsByPlacementMock(rule)
  assert.deepEqual(
    metrics.map(({ dictCode }) => dictCode),
    [
      'opportunityCount',
      'activeOpportunities',
      'contractCount',
      'totalAmount',
      'receivedAmount',
      'activeContracts',
      'visitCount'
    ]
  )
  assert.deepEqual(
    ruleFields.map(({ dictCode, fieldType }) => [dictCode, fieldType]),
    [
      ['enabled', 'switch'],
      ['remark', 'textarea'],
      ['regionAssignments', 'cascader']
    ]
  )
  for (const position of [overview, rule]) {
    const page = tree
      .find(({ value }) => value === position.menu)
      ?.children.find(({ value }) => value === position.subPage)
    assert.ok(page?.children.some(({ value }) => value === position.subModule))
  }
  assert.ok([...metrics, ...ruleFields].every(({ defId, dictStatus }) => defId && dictStatus === 1))

  const customerPage = readFileSync(
    new URL('../views/customer-panorama/index.vue', import.meta.url),
    'utf8'
  )
  const ruleCard = readFileSync(
    new URL(
      '../views/system-config/assign-rule/components/RegionAssignRuleCard.vue',
      import.meta.url
    ),
    'utf8'
  )
  assert.match(customerPage, /getFieldsByPlacement\(customerOverviewLocation\)/)
  assert.match(
    ruleCard,
    /<DynamicFormRuntime\b[^>]*menu="system_config"\s+sub-page="sys_assign_rule"\s+sub-module="rule_basic"/
  )
  assert.match(ruleCard, /<DynamicFormRuntime\s+v-if="configReady"/)
})

test('菜单对应的字段位置在编排、字典导航和绑定记录中使用菜单全名', () => {
  const catalog = getPlacementCatalogMock()
  const { tree } = getDictLocationTreeMock(mockDictDefinitions, mockFieldPlacements)
  const records = [...mockDictDefinitions, ...mockFieldPlacements]

  for (const [menuPath, [menu, pages]] of Object.entries(positionMenus)) {
    const menuRoute = routeModules.find((route) => route.path === menuPath)
    assert.ok(menuRoute, menuPath)
    const menuName = chineseMenuTitle(menuRoute.meta.title)
    const catalogMenu = catalog.find((node) => node.value === menu)
    const dictMenu = tree.find((node) => node.value === menu)
    assert.equal(catalogMenu?.label, menuName, menuPath)
    if (mockDictDefinitions.some((record) => record.menu === menu)) {
      assert.equal(dictMenu?.label, menuName, menuPath)
    }
    for (const record of records.filter((record) => record.menu === menu)) {
      assert.equal(record.menuName, menuName, `${menuPath}: ${record.dictCode}`)
    }

    for (const [pagePath, subPage] of Object.entries(pages)) {
      const path = `${menuPath}/${pagePath}`
      const pageRoute = menuRoute.children?.find((route) => route.path === pagePath)
      assert.ok(pageRoute, path)
      const pageName = chineseMenuTitle(pageRoute.meta.title)
      assert.equal(
        catalogMenu?.children?.find((node) => node.value === subPage)?.label,
        pageName,
        path
      )
      if (
        mockDictDefinitions.some((record) => record.menu === menu && record.subPage === subPage)
      ) {
        assert.equal(
          dictMenu?.children.find((node) => node.value === subPage)?.label,
          pageName,
          path
        )
      }

      for (const record of records.filter(
        (record) => record.menu === menu && record.subPage === subPage
      )) {
        assert.equal(record.subPageName, pageName, `${path}: ${record.dictCode}`)
      }
    }
  }
})

test('客户全景和分配规则拒绝绑定页面无法读取或保存的字段', () => {
  for (const position of [
    loc('customer', 'customer_panorama', 'panorama_overview'),
    loc('system_config', 'sys_assign_rule', 'rule_basic')
  ]) {
    assert.throws(
      () => addFieldPlacementMock({ ...position, dictCode: 'customerGrade' }),
      /不支持该字段/
    )
    const [placement] = getFieldsByPlacementMock(position).list
    assert.throws(
      () => updateFieldPlacementMock(placement.id, { dictCode: 'customerGrade' }),
      /不支持该字段/
    )
  }
})

test('客户全景按配置保留分组顺序，并随客户统计值更新条件显隐', () => {
  const { list } = getFieldsByPlacementMock(customerOverviewLocation)
  const source = list.find(({ dictCode }) => dictCode === 'contractCount')!
  const target = list.find(({ dictCode }) => dictCode === 'totalAmount')!
  const heading = { ...source, id: -1, nodeType: 'group' as const, dictCode: '', orderNum: 0 }
  const fields = [target, source, heading, { ...source, id: -2, dictCode: 'customerGrade' }]
  const rules = [
    {
      ...customerOverviewLocation,
      name: '有合同时展示签约总额',
      targetPlacementId: target.id,
      action: 'show' as const,
      logic: 'and' as const,
      conditions: [{ sourcePlacementId: source.id, operator: 'gt' as const, value: 0 }],
      enabled: true
    }
  ]
  const stats = {
    opportunityCount: 0,
    activeOpportunities: 0,
    contractCount: 0,
    totalAmount: 0,
    receivedAmount: 0,
    activeContracts: 0,
    visitCount: 0
  }
  assert.deepEqual(
    resolveOverviewLayout(fields, rules, stats).map(({ id }) => id),
    [heading.id, source.id]
  )
  assert.deepEqual(
    resolveOverviewLayout(fields, rules, { ...stats, contractCount: 1 }).map(({ id }) => id),
    [heading.id, source.id, target.id]
  )
})

test('保留立项分配列表的原位置，并标明与招投标待立项共用', () => {
  const position = loc('bidding', 'bidding_assign', 'list_column')
  assert.match(position.subModuleName, /招投标待立项/)
  assert.ok(
    mockFieldPlacements.some(
      (record) =>
        record.menu === position.menu &&
        record.subPage === position.subPage &&
        record.subModule === position.subModule &&
        record.subModuleName === position.subModuleName
    )
  )
})
