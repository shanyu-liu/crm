// 临时探针：检查种子 validation 与 fieldType 是否匹配（编辑器不渲染的类型上是否配了校验）
import { mockDictDefinitions } from '../src/mock/dictionary'

const TEXTUAL = ['text', 'textarea', 'phone', 'email']
const NUMERIC = ['number', 'amount']

const LEN_KEYS = ['minLength', 'maxLength', 'regexPreset', 'regexCustom']
const NUM_KEYS = ['min', 'max']

let bad = 0
let total = 0

for (const d of mockDictDefinitions as any[]) {
  const v = d.validation
  if (!v) continue
  total++
  const keys = Object.keys(v)
  const isTextual = TEXTUAL.includes(d.fieldType)
  const isNumeric = NUMERIC.includes(d.fieldType)
  const offenders: string[] = []
  for (const k of keys) {
    if (LEN_KEYS.includes(k) && !isTextual) offenders.push(k)
    if (NUM_KEYS.includes(k) && !isNumeric) offenders.push(k)
    if (k === 'unique' && !isTextual && !isNumeric) offenders.push(k)
  }
  if (offenders.length) {
    bad++
    console.error(
      `MISMATCH id=${d.id} ${d.menu}/${d.subPage}/${d.subModule} ${d.dictCode} type=${d.fieldType} 越界项=${offenders.join(',')}`
    )
  }
}

console.error(`\n带 validation 的定义 ${total} 条，类型不匹配 ${bad} 条`)
