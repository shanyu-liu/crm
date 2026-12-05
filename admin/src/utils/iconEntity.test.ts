import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeIconEntity } from './iconEntity'

test('decodes only a single hexadecimal icon entity', () => {
  assert.equal(decodeIconEntity('&#xe694;'), '\ue694')
  assert.equal(decodeIconEntity('<img src=x onerror=alert(1)>'), '')
  assert.equal(decodeIconEntity('&#x110000;'), '')
})
