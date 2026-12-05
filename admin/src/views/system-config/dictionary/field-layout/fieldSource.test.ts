import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getOutOfPoolFields, getReferableFields } from './fieldSource'

test('字段库只列当前菜单下启用字段且按编码去重', () => {
  const definitions = [
    {
      dictCode: 'customerName',
      dictName: '客户名称',
      menu: 'customer',
      subPage: 'visit',
      subModule: 'form',
      status: 1
    },
    {
      dictCode: 'customerName',
      dictName: '客户名称',
      menu: 'customer',
      subPage: 'visit',
      subModule: 'list',
      status: 1
    },
    {
      dictCode: 'customerName',
      dictName: '客户名称',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'form',
      status: 1
    },
    {
      dictCode: 'disabled',
      dictName: '停用字段',
      menu: 'customer',
      subPage: 'visit',
      subModule: 'form',
      status: 0
    }
  ] as any

  assert.deepEqual(getReferableFields(definitions, 'customer', 'visit', 'list'), [definitions[1]])
})

test('拜访列表只保留本页面字段，客户名称使用已配置列并排除表单客户选择器', () => {
  const definitions = [
    {
      dictCode: 'customerId',
      dictName: '客户名称',
      menu: 'customer',
      subPage: 'visit_record',
      subModule: 'visit_basic',
      status: 1
    },
    {
      dictCode: 'name',
      dictName: '客户名称',
      menu: 'customer',
      subPage: 'customer_detail',
      subModule: 'basic_info',
      status: 1
    }
  ] as any
  const column = { dictCode: 'customerName', dictName: '客户名称', fieldType: 'text' } as const
  assert.deepEqual(
    getReferableFields(definitions, 'customer', 'visit_record', 'list_column', undefined, [column]),
    [column]
  )
})

test('池外字段：排除池内已给出、停用、字段池显式排除的编码，按编码去重并标记 outOfPool', () => {
  const definitions = [
    {
      dictCode: 'name',
      dictName: '商机名称',
      fieldType: 'text',
      menu: 'opportunity',
      subPage: 'opportunity_detail',
      subModule: 'basic_info',
      status: 1
    },
    {
      dictCode: 'contractAmount',
      dictName: '合同金额',
      fieldType: 'number',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'form',
      status: 1
    },
    {
      dictCode: 'contractAmount',
      dictName: '合同金额',
      fieldType: 'number',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'list',
      status: 1
    },
    {
      dictCode: 'customerId',
      dictName: '客户单位',
      fieldType: 'select',
      menu: 'customer',
      subPage: 'customer_detail',
      subModule: 'basic_info',
      status: 1
    },
    {
      dictCode: 'disabledField',
      dictName: '停用字段',
      fieldType: 'text',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'form',
      status: 0
    }
  ] as any
  const referable = [{ dictCode: 'name', dictName: '商机名称', fieldType: 'text' }] as any

  assert.deepEqual(
    getOutOfPoolFields(definitions, 'opportunity', 'opportunity_pending', 'list_column', referable),
    [{ dictCode: 'contractAmount', dictName: '合同金额', fieldType: 'number', outOfPool: true }]
  )
})

test('固定字段位置不放开池外搜索：页面只渲染清单内字段，池外字段拖入也不会显示', () => {
  const definitions = [
    {
      dictCode: 'contractAmount',
      dictName: '合同金额',
      fieldType: 'number',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'form',
      status: 1
    }
  ] as any
  assert.deepEqual(
    getOutOfPoolFields(
      definitions,
      'opportunity',
      'opportunity_pending',
      'list_column',
      [],
      ['name']
    ),
    []
  )
})

test('池外字段同码多定义：同菜单定义优先作代表，与接口顺序无关；其它定义名称进别名', () => {
  const definitions = [
    {
      dictCode: 'status',
      dictName: '合同状态',
      fieldType: 'select',
      menu: 'contract',
      subPage: 'archive',
      subModule: 'list',
      status: 1
    },
    {
      dictCode: 'status',
      dictName: '商机状态',
      fieldType: 'radio',
      menu: 'opportunity',
      subPage: 'opportunity_detail',
      subModule: 'basic_info',
      status: 1
    },
    {
      dictCode: 'status',
      dictName: '客户状态',
      fieldType: 'select',
      menu: 'customer',
      subPage: 'customer_detail',
      subModule: 'basic_info',
      status: 1
    }
  ] as any
  const run = (defs: any) =>
    getOutOfPoolFields(defs, 'opportunity', 'opportunity_pending', 'list_column', [])

  const [field] = run(definitions)
  assert.equal(field.dictName, '商机状态')
  assert.equal(field.fieldType, 'radio')
  assert.equal(field.outOfPool, true)
  assert.deepEqual([...(field.aliases ?? [])].sort(), ['合同状态', '客户状态'].sort())

  // 接口顺序反过来，代表定义不变
  const [reversed] = run([...definitions].reverse())
  assert.equal(reversed.dictName, '商机状态')
  assert.equal(reversed.fieldType, 'radio')
})
