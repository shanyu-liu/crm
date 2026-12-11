import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import { parseImportFile } from './importExcel'

test('import parser reads field names from the second row of grouped headers', async () => {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['合同基本信息', '交付信息', null],
    ['合同名称', '交付业务类别', '业务类型（紧密）'],
    ['示例合同', '紧密型', '业务分包（划小模式）']
  ])
  sheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } },
    { s: { r: 0, c: 1 }, e: { r: 0, c: 2 } }
  ]
  XLSX.utils.book_append_sheet(workbook, sheet, '数据填写')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  const file = { arrayBuffer: async () => buffer } as File

  const rows = await parseImportFile(file)

  assert.deepEqual(rows, [
    {
      合同名称: '示例合同',
      交付业务类别: '紧密型',
      '业务类型（紧密）': '业务分包（划小模式）'
    }
  ])
})

test('import parser keeps grouped headers after rows are inserted above the template', async () => {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    [],
    ['合同基本信息', '交付信息', null],
    ['合同名称', '交付业务类别', '业务类型（紧密）'],
    ['示例合同', '紧密型', '业务分包（划小模式）']
  ])
  sheet['!merges'] = [
    { s: { r: 1, c: 0 }, e: { r: 1, c: 0 } },
    { s: { r: 1, c: 1 }, e: { r: 1, c: 2 } }
  ]
  XLSX.utils.book_append_sheet(workbook, sheet, '数据填写')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  const file = { arrayBuffer: async () => buffer } as File

  const rows = await parseImportFile(file)

  assert.deepEqual(rows, [
    {
      合同名称: '示例合同',
      交付业务类别: '紧密型',
      '业务类型（紧密）': '业务分包（划小模式）'
    }
  ])
})

test('import parser rejects missing and unexpected columns instead of silently dropping values', async () => {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['*合同名称', '客户备注'],
    ['示例合同', '需要保留的内容']
  ])
  XLSX.utils.book_append_sheet(workbook, sheet, '数据填写')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  const file = { arrayBuffer: async () => buffer } as File

  await assert.rejects(
    parseImportFile(file, ['合同名称', '合同编号']),
    /模板列不匹配.*缺少：合同编号.*多余：客户备注/
  )
})

test('导入解析允许旧模板缺少新增的可见范围列', async () => {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([['客户名称'], ['示例客户']])
  XLSX.utils.book_append_sheet(workbook, sheet, '数据填写')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  const file = { arrayBuffer: async () => buffer } as File

  const rows = await parseImportFile(file, ['客户名称', '可见范围'], ['可见范围'])
  assert.deepEqual(rows, [{ 客户名称: '示例客户' }])
})
