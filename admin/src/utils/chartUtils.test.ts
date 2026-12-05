import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertFunctionStrings } from './chartUtils'

test('does not execute code embedded in formatter strings', () => {
  const marker = '__chart_formatter_executed__'
  delete (globalThis as Record<string, unknown>)[marker]

  const config = convertFunctionStrings({
    labelFormatter: `() => { globalThis.${marker} = true; return 'x' }`
  })

  assert.equal((globalThis as Record<string, unknown>)[marker], undefined)
  assert.equal(typeof config.labelFormatter, 'string')
})

test('converts only the safe template formatter form', () => {
  const config = { axis: { y: { labelFormatter: '(value) => `${value} mm`' } }, max: 10 }
  const converted = convertFunctionStrings(config)
  assert.equal(converted.axis.y.labelFormatter(12), '12 mm')
  assert.equal(converted.max, 10)
})
