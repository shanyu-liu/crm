import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatCustomerGrade } from './customerGrade'

describe('formatCustomerGrade', () => {
  it('formats snapshot grades and preserves legacy empty values', () => {
    assert.equal(formatCustomerGrade('A'), 'A（重点客户）')
    assert.equal(formatCustomerGrade('B'), 'B（成长客户）')
    assert.equal(formatCustomerGrade(), '—')
    assert.equal(formatCustomerGrade('X'), '—')
  })
})
