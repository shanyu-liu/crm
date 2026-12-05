import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('商机详情审批流处理完成后会刷新详情与工作台数据', async () => {
  const source = await readFile(new URL('./OpportunityDetail.vue', import.meta.url), 'utf8')

  assert.match(source, /@handled="handleApprovalHandled"/)
  assert.match(
    source,
    /function handleApprovalHandled\(\)\s*\{[\s\S]*approvalFlowRef\.value\?\.reload\(\)[\s\S]*emit\('refresh'\)/
  )
})
