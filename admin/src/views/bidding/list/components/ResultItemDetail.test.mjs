import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ResultItemDetail.vue', import.meta.url), 'utf8')

test('开标结果详情使用与标书管理相同的小号文字', () => {
  const dynamicDetail = readFileSync(
    new URL('../../../../components/DynamicForm/DynamicDetail.vue', import.meta.url),
    'utf8'
  )

  assert.match(source, /<DynamicDetail[\s\S]*?size="small"/)
  assert.match(dynamicDetail, /size\?:\s*'large'\s*\|\s*'default'\s*\|\s*'small'/)
  assert.match(dynamicDetail, /<DetailDescriptions[\s\S]*?:size="size"/)
})

test('开标结果条目采用与标书管理一致的卡片和表格详情布局', () => {
  assert.match(source, /presentation="table"/)
  assert.match(source, /border:\s*1px solid var\(--el-border-color-lighter\)/)
  assert.match(source, /border-radius:\s*6px/)
  assert.match(source, /padding:\s*12px/)
  assert.match(source, /\.result-item__header[\s\S]*justify-content:\s*space-between/)
})

test('结果说明按结果类型展示，不再使用误导性的备注标题', () => {
  const placements = readFileSync(
    new URL('../../../../mock/dict/fieldPlacements.ts', import.meta.url),
    'utf8'
  )

  assert.match(placements, /brField\(1756, 'resultRemark', 22, '结果说明', 24\)/)
  assert.match(source, /#label:resultRemark/)
  assert.match(source, /resultRemarkLabel[\s\S]*流标\/废标原因/)
  assert.match(source, /resultRemarkLabel[\s\S]*未中标原因/)
  assert.match(source, /resultRemarkLabel[\s\S]*结果说明/)
  assert.doesNotMatch(source, /v-if="isVoidBid"/)
})

test('编辑表单与详情页使用完全一致的结果原因标题', () => {
  const formSource = readFileSync(new URL('./ResultForm.vue', import.meta.url), 'utf8')

  assert.match(formSource, /v-if="form\.result === 2"[\s\S]*label="未中标原因"/)
  assert.match(
    formSource,
    /v-else-if="form\.result === 3 \|\| form\.result === 4"[\s\S]*label="废标\/流标原因"/
  )
  assert.match(formSource, /v-else label="结果说明"/)
})

test('未中标结果不再展示归因字段', () => {
  const detailSource = readFileSync(new URL('./BiddingDetail.vue', import.meta.url), 'utf8')

  assert.doesNotMatch(source, /未中标原因（归因）/)
  assert.doesNotMatch(source, /attribution/)
  assert.doesNotMatch(detailSource, /未中标原因（归因）/)
  assert.doesNotMatch(detailSource, /未中标\/废标归因/)
  assert.doesNotMatch(detailSource, /AttributionForm/)
})

test('结果页保留登记结果入口，不因在途审批隐藏', () => {
  const detailSource = readFileSync(new URL('./BiddingDetail.vue', import.meta.url), 'utf8')

  assert.match(
    detailSource,
    /v-if="canRegister && !isVoided && canResult"[^>]*@click="openResultForm\(null\)"[^<]*登记结果/
  )
  // 入口只受按钮权限 canResult 控制，不因在途审批隐藏：截出该按钮开标签，断言其中不含在途判断
  const btn = detailSource.match(/<ElButton[^>]*openResultForm\(null\)[^>]*>/)?.[0] ?? ''
  assert.ok(btn, '找到登记结果按钮')
  assert.doesNotMatch(btn, /hasPending/)
})

test('开标结果详情展示创建人和创建时间', () => {
  assert.match(source, /#detail:creatorName/)
  assert.match(source, /#detail:recordTime/)
  assert.match(
    readFileSync(new URL('../../../../mock/dict/fieldPlacements.ts', import.meta.url), 'utf8'),
    /brField\([^\n]+, 'creatorName', [^\n]+, '创建人'/
  )
})
