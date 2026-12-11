import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchExportDetailRows } from './exportDetails'

test('export detail rows preserve parent links and fail visibly when a fetch fails', async () => {
  const detail = {
    name: '审批记录',
    parentColumns: [{ prop: 'code', label: '业务编号' }],
    fetch: async () => [{ code: 'CHILD', decision: '通过' }]
  }
  const rows = await fetchExportDetailRows(detail, { code: 'PARENT' })
  assert.deepEqual(rows, [{ code: 'PARENT', decision: '通过' }])

  await assert.rejects(
    fetchExportDetailRows(
      {
        ...detail,
        fetch: async () => {
          throw new Error('接口超时')
        }
      },
      { code: 'PARENT' }
    ),
    /导出「审批记录」明细失败.*PARENT.*接口超时/
  )
})
