import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  businessStageTagColors,
  businessStatusTagColor,
  getBusinessStatusTagStyle
} from './businessStatusTag'

describe('business status tag palette', () => {
  it('keeps eight distinct stage hues while using a muted matching treatment', () => {
    assert.deepEqual(Object.keys(businessStageTagColors), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
    assert.equal(new Set(Object.values(businessStageTagColors)).size, 8)
    const style = getBusinessStatusTagStyle(businessStageTagColors.A)
    assert.ok(style)
    assert.match(style.backgroundColor, /10%/)
    assert.match(style.borderColor, /28%/)
    assert.match(style.color, /#1f2937/)
  })

  it('assigns distinct colors to the application status labels', () => {
    const labels = [
      '待跟进',
      '跟进中',
      '谈判中',
      '转招投标',
      '已赢单',
      '已输单',
      '已作废',
      '待审批',
      '审批中',
      '已驳回',
      '未发起',
      '已转招投标',
      '待分配',
      '已分配',
      '待审核',
      '有效',
      '无效',
      '潜在客户',
      '合作客户',
      '启用',
      '停用',
      '已提交',
      '已通过',
      '待处理',
      '处理中',
      '已完成',
      '已取消',
      '已撤回',
      '待立项',
      '已立项',
      '待确认',
      '已确认',
      '已终止',
      '已关闭',
      '未转化',
      '已转商机',
      '转商机审批中',
      '转商机已驳回',
      'A 级',
      'B 级',
      'C 级'
    ]
    const colors = labels.map((label) => businessStatusTagColor(label))
    assert.equal(new Set(colors).size, new Set(labels).size)
    assert.deepEqual(
      Object.values(businessStageTagColors),
      labels
        .slice(0, 7)
        .concat(labels[10])
        .map((label) => businessStatusTagColor(label))
    )
    assert.equal(businessStatusTagColor('跟进中'), businessStatusTagColor('跟进中'))
  })

  it('scopes shared business-status colors instead of theming every Element tag', async () => {
    const stylesheet = await readFile(
      new URL('../assets/styles/el-ui.scss', import.meta.url),
      'utf8'
    )
    assert.match(stylesheet, /\.business-status-tag\.el-tag/)
    assert.doesNotMatch(
      stylesheet,
      /\.el-tag\.el-tag--(?:primary|success|warning|danger|info)\s*\{/
    )
  })
})
