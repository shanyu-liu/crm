import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRegionPath, regionPathError, formatRegionText } from './chinaRegion'

test('存量地区文本按省市数据解析为两级路径', () => {
  assert.deepEqual(parseRegionPath('江苏省南京市'), ['江苏省', '南京市'])
  assert.deepEqual(parseRegionPath('江苏省/南京市'), ['江苏省', '南京市'])
  assert.deepEqual(parseRegionPath('内蒙古自治区呼和浩特市'), ['内蒙古自治区', '呼和浩特市'])
  assert.deepEqual(parseRegionPath('吉林省吉林市'), ['吉林省', '吉林市'])
  assert.deepEqual(parseRegionPath('香港特别行政区'), ['香港特别行政区'])
  assert.deepEqual(parseRegionPath('北京市'), ['北京市'])
})

test('区县等更细的部分丢弃，只保留省市', () => {
  assert.deepEqual(parseRegionPath('北京市朝阳区'), ['北京市'])
  assert.deepEqual(parseRegionPath('北京市/朝阳区'), ['北京市'])
  assert.deepEqual(parseRegionPath('江苏省 南京市 鼓楼区'), ['江苏省', '南京市'])
  assert.deepEqual(parseRegionPath('江苏省南京市鼓楼区'), ['江苏省', '南京市'])
})

test('省份对不上时留空，市对不上时只保留省', () => {
  assert.deepEqual(parseRegionPath('华东'), [])
  assert.deepEqual(parseRegionPath('江苏 南京'), [])
  assert.deepEqual(parseRegionPath('江苏省杭州市'), ['江苏省'])
  assert.deepEqual(parseRegionPath(''), [])
  assert.deepEqual(parseRegionPath(null), [])
})

test('数组值按省市数据校验', () => {
  assert.deepEqual(parseRegionPath(['浙江省', '杭州市']), ['浙江省', '杭州市'])
  // 市不属于该省时退回只保留省（与文本「江苏省杭州市」同口径），保证「只选省命中全省」不漏记录
  assert.deepEqual(parseRegionPath(['江苏省', '杭州市']), ['江苏省'])
  assert.equal(regionPathError(['江苏省', '杭州市']), '「杭州市」不属于江苏省')
  assert.equal(regionPathError(['火星']), '省份「火星」不存在')
  assert.equal(regionPathError([]), '')
})

test('显示文本：数组用「/」连接，旧文本原样，空值显示「-」', () => {
  assert.equal(formatRegionText(['江苏省', '南京市']), '江苏省/南京市')
  assert.equal(formatRegionText([]), '-')
  assert.equal(formatRegionText('江苏省南京市'), '江苏省南京市')
  assert.equal(formatRegionText(undefined), '-')
})
