import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mergeExportColumns } from './exportColumnMerge'
import { exportCellValue } from './exportCellValue'

describe('导出单元格值', () => {
  it('应保留标量值并序列化数组和对象', () => {
    assert.equal(exportCellValue(null), '')
    assert.equal(exportCellValue(false), false)
    assert.equal(exportCellValue(12), 12)
    assert.equal(exportCellValue(['张三', { id: 2 }]), '["张三",{"id":2}]')
    assert.equal(exportCellValue({ name: '苏州' }), '{"name":"苏州"}')
  })
})

describe('导出列合并', () => {
  it('应保留详情固定字段，并优先使用列表列的顺序和格式化器', () => {
    const formatter = () => '列表格式'
    const columns = mergeExportColumns(
      [
        { prop: 'name', label: '商机名称', formatter },
        { prop: 'budget', label: '商机金额' }
      ],
      [
        { prop: 'budget', label: '金额(万元)', formatter: () => '详情格式' },
        { prop: 'supportFields.salaryStandard', label: '薪酬福利标准' }
      ]
    )

    assert.deepEqual(
      columns.map((column) => column.prop),
      ['name', 'budget', 'supportFields.salaryStandard']
    )
    assert.equal(columns[1].label, '商机金额')
    assert.equal(columns[0].formatter?.('', {}), '列表格式')
  })
})
