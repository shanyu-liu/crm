import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./BiddingInfoEdit.vue', import.meta.url), 'utf8')

for (const code of ['marketOwner', 'deliveryOwnerId']) {
  test(`${code} 从启用的组织人员中搜索多选`, () => {
    const field = source.match(
      new RegExp(`<template #field:${code}[^>]*>([\\s\\S]*?)</template>`)
    )?.[1]
    assert.ok(field)
    assert.match(field, /<ElSelect\b[^>]*\bmultiple\b[^>]*\bfilterable\b[^>]*\bclearable\b/)
    assert.match(field, /@update:model-value="set"/)
    assert.match(source, /getUserList\(\{ status: 1, \.\.\.p \}\)/)
  })
}
