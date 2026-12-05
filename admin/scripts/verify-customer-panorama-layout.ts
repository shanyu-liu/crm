import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc'

const pagePath = resolve(process.cwd(), 'src/views/customer-panorama/index.vue')
const source = readFileSync(pagePath, 'utf8')
const { descriptor, errors: parseErrors } = parse(source, { filename: pagePath })

assert.deepEqual(parseErrors, [], '客户全景单文件组件解析失败')
assert.ok(descriptor.template, '缺少页面模板')
assert.ok(descriptor.scriptSetup, '缺少 script setup')
assert.equal(descriptor.styles.length, 1, '页面应保留一个 scoped 样式块')

const componentId = 'customer-panorama-layout-test'
const templateSource = descriptor.template.content
const scriptSource = descriptor.scriptSetup.content
const styleBlock = descriptor.styles[0]
const scriptResult = compileScript(descriptor, { id: componentId })

const templateResult = compileTemplate({
  id: componentId,
  ast: descriptor.template.ast,
  filename: pagePath,
  source: templateSource,
  scoped: descriptor.styles.some((style) => style.scoped),
  compilerOptions: {
    bindingMetadata: scriptResult.bindings,
    expressionPlugins: ['typescript']
  }
})
assert.deepEqual(templateResult.errors, [], '客户全景模板编译失败')

const styleResult = compileStyle({
  id: componentId,
  filename: pagePath,
  source: styleBlock.content,
  scoped: styleBlock.scoped,
  preprocessLang: styleBlock.lang as 'scss'
})
assert.deepEqual(styleResult.errors, [], '客户全景样式编译失败')

const requiredTemplatePatterns: Array<[RegExp, string]> = [
  [/class="panorama-header"/, '缺少顶部客户摘要区'],
  [/class="panorama-content"/, '缺少主体双栏容器'],
  [/class="organization-panel"/, '缺少左侧客户组织树面板'],
  [/class="overview-panel"/, '缺少右侧经营概览面板'],
  [/class="statistic-grid"/, '缺少集中式统计指标网格'],
  [/highlight-current/, '客户组织树未启用当前节点高亮'],
  [/ElSkeleton v-if="loading"/, '客户组织树缺少加载状态'],
  [/v-else-if="customerTree\.length"/, '加载完成后未正确区分组织树数据与空状态'],
  [/ElEmpty v-else description="暂无客户组织数据"/, '缺少客户树空状态'],
  [/ElEmpty v-else description="请从左侧客户组织树选择客户"/, '缺少未选择客户引导'],
  [/:title="selectedCustomer\?\.name \|\| '请选择客户'"/, '顶部客户名称缺少完整名称提示'],
  [/:title="selectedCustomer\.name"/, '经营概览客户名称缺少完整名称提示'],
  [/暂未分配负责人/g, '负责人空值文案未统一']
]

for (const [pattern, message] of requiredTemplatePatterns) {
  assert.match(templateSource, pattern, message)
}

assert.match(templateSource, /customerStatus/, '客户状态未使用真实 customerStatus 字段')
assert.doesNotMatch(templateSource, /data\.status/, '不应读取 Customer 类型中不存在的 status 字段')
assert.match(scriptSource, /loading\.value = true/, '请求开始时未进入加载状态')
assert.match(
  scriptSource,
  /finally\s*{[\s\S]*loading\.value = false/,
  '请求结束后未在 finally 中关闭加载状态'
)

const requiredStylePatterns: Array<[RegExp, string]> = [
  [
    /\.panorama-content\s*{[\s\S]*grid-template-columns:\s*minmax\(280px, 320px\) minmax\(0, 1fr\)/,
    '桌面端未实现约 300px 左栏与自适应右栏'
  ],
  [
    /\.statistic-grid\s*{[\s\S]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/,
    '桌面端统计区未实现三列网格'
  ],
  [
    /@media \((?:max-width:\s*1100px|width\s*<=\s*1100px)\)[\s\S]*\.panorama-content\s*{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/,
    '1100px 以下未切换为上下布局'
  ],
  [
    /@media \((?:max-width:\s*768px|width\s*<=\s*768px)\)[\s\S]*\.statistic-grid\s*{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/,
    '768px 以下统计区未切换为单列'
  ],
  [/box-shadow:\s*none !important/, '卡片未遵循无阴影规范'],
  [/border-radius:\s*12px/, '卡片未遵循 12px 圆角规范']
]

for (const [pattern, message] of requiredStylePatterns) {
  assert.match(styleBlock.content, pattern, message)
}

console.log('客户全景布局编译与验收通过')
