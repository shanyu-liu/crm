import assert from 'node:assert/strict'
import test from 'node:test'
import { getCustomerPrefillRows, recognizeCustomerImage } from './customerOcr'

test('核对清单保留手填值，按所属类别显示成立日期', async () => {
  const result = await recognizeCustomerImage(
    new File(['x'], '截图.png', { type: 'image/png' }),
    '企查查截图'
  )
  const existing = { name: '手动输入的名称', address: '  ', taxNumber: '', establishDate: '' }
  const rows = getCustomerPrefillRows(result, existing, 'pending')
  assert.deepEqual(
    rows.filter((row) => row.fill).map((row) => row.key),
    ['taxNumber', 'address', 'establishDate']
  )
  assert.equal(rows[0].existing, existing.name)
  assert.deepEqual(
    getCustomerPrefillRows(result, { name: '' }, 'hidden').map((row) => row.key),
    ['name']
  )
  assert.equal(rows.at(-1)?.deferred, true)
  assert.ok(
    !getCustomerPrefillRows(result, existing, 'hidden').some((row) => row.key === 'establishDate')
  )
  assert.ok(!getCustomerPrefillRows(result, result, 'visible').some((row) => row.fill))
})

test('两类企业图片提供可核对的模拟结果，忽略文件名中的企业信息', async () => {
  const file = new File(['demo'], '截图.png', { type: 'image/png' })
  const license = await recognizeCustomerImage(file, '营业执照')
  const profile = await recognizeCustomerImage(file, '企查查截图')
  assert.equal(license.taxNumber.length, 18)
  assert.notEqual(license.name, profile.name)
  assert.ok(profile.address && profile.establishDate)
  await assert.rejects(
    recognizeCustomerImage(new File([], 'empty.png', { type: 'image/png' }), '营业执照'),
    /空/
  )
  await assert.rejects(
    recognizeCustomerImage(new File(['x'], 'text.txt', { type: 'text/plain' }), '营业执照'),
    /图片/
  )
})
