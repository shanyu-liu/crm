import assert from 'node:assert/strict'
import test from 'node:test'
import { WORKBENCH_TYPE_NAMES, getWorkbenchTypeTagStyle } from './workbenchTypeTag'

function colorKey(typeName: string) {
  const style = getWorkbenchTypeTagStyle(typeName)
  return `${style.backgroundColor}|${style.color}|${style.borderColor}`
}

test('审批类型、待办类型和逾期徽标都使用互不相同的标签颜色', () => {
  const colors = WORKBENCH_TYPE_NAMES.map(colorKey)
  assert.equal(new Set(colors).size, WORKBENCH_TYPE_NAMES.length)
})

test('逾期徽标沿用独立的红色警示，同时匹配类型标签的浅底描边', () => {
  const style = getWorkbenchTypeTagStyle('已逾期')
  assert.equal(style.color, '#cf1322')
  assert.equal(style.backgroundColor, '#fff1f0')
  assert.equal(style.borderColor, '#ffa39e')
})

test('工作台类型标签使用接近商机状态标签的低饱和度配色', () => {
  for (const typeName of [...WORKBENCH_TYPE_NAMES, '新工作台类型']) {
    const style = getWorkbenchTypeTagStyle(typeName)
    const saturation = String(style.backgroundColor).match(/hsl\([^,]+,\s*(\d+(?:\.\d+)?)%/)
    const textColor = String(style.color).match(
      /hsl\([^,]+,\s*(\d+(?:\.\d+)?)%,\s*(\d+(?:\.\d+)?)%/
    )
    if (saturation) {
      assert.ok(Number(saturation[1]) <= 50, `${typeName} 背景饱和度应不高于 50%`)
      assert.ok(textColor && Number(textColor[1]) >= 75, `${typeName} 文字应保持鲜明`)
      assert.ok(Number(textColor[2]) >= 40, `${typeName} 文字亮度应足够`)
    }
  }
})

test('截图中的不同审批类型分别着色，同一类型保持颜色稳定', () => {
  assert.notEqual(colorKey('合同审批'), colorKey('合同终止'))
  assert.notEqual(colorKey('合同审批'), colorKey('投标费用申请'))
  assert.notEqual(colorKey('投标费用申请'), colorKey('材料上传审核'))
  assert.equal(colorKey('合同审批'), colorKey('合同审批'))
})

test('新类型也获得稳定且不与已登记类型重复的颜色', () => {
  assert.equal(colorKey('新工作台类型'), colorKey('新工作台类型'))
  assert.notEqual(colorKey('新工作台类型'), colorKey('新工作台类型二'))
  assert.ok(!new Set(WORKBENCH_TYPE_NAMES.map(colorKey)).has(colorKey('新工作台类型')))
})

test('未知类型较多时仍逐一分配不同颜色', () => {
  const unknownTypes = Array.from({ length: 200 }, (_, index) => `未登记工作台类型${index}`)
  const colors = [...WORKBENCH_TYPE_NAMES, ...unknownTypes].map(colorKey)
  assert.equal(new Set(colors).size, colors.length)
})
