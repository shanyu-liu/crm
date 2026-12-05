import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NodeTypes, parse as parseTemplate, type TemplateChildNode } from '@vue/compiler-dom'
import { parse as parseSfc } from '@vue/compiler-sfc'
import test from 'node:test'

const source = readFileSync(new URL('./BidDocumentTab.vue', import.meta.url), 'utf8')
const { descriptor, errors } = parseSfc(source)
assert.deepEqual(errors, [])

const template = parseTemplate(descriptor.template?.content ?? '')

function hasWithdrawReviewButton(nodes: TemplateChildNode[]): boolean {
  return nodes.some((node) => {
    if (node.type !== NodeTypes.ELEMENT) return false

    const isWithdrawButton =
      node.tag === 'ElButton' &&
      node.children.some(
        (child) => child.type === NodeTypes.TEXT && child.content.trim() === '撤回审核'
      )

    return isWithdrawButton || hasWithdrawReviewButton(node.children)
  })
}

test('招投标详情的标书卡片不显示撤回审核按钮', () => {
  assert.equal(hasWithdrawReviewButton(template.children), false)
})

test('标书制作和审核记录详情展示创建人', () => {
  assert.match(
    source,
    /label="创建人">\{\{ m\.creatorName \|\| '-' \}\}<\/ElDescriptionsItem>\s*<ElDescriptionsItem label="创建时间">\{\{ m\.createTime/
  )
  assert.match(
    source,
    /label="创建人">\{\{ r\.creatorName \|\| '-' \}\}<\/ElDescriptionsItem>\s*<ElDescriptionsItem label="创建时间">\{\{ r\.createTime/
  )
})
