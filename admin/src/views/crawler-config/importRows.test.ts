import assert from 'node:assert/strict'
import test from 'node:test'
import { enrichCrawlerImportRow } from './importRows'

test('normalizes crawler times in chronological order and removes duplicates', () => {
  const payload: Record<string, unknown> = {
    url: 'https://example.com',
    crawlTimes: '14:00，02:00,08:00,08:00'
  }
  assert.deepEqual(enrichCrawlerImportRow(payload), [])
  assert.deepEqual(payload.crawlTimes, ['02:00', '08:00', '14:00'])
})

test('rejects invalid crawler time values', () => {
  const payload: Record<string, unknown> = { url: 'https://example.com', crawlTimes: '25:00' }
  assert.deepEqual(enrichCrawlerImportRow(payload), ['抓取时间「25:00」格式不正确，应为 HH:mm'])
})

test('requires at least one crawler time', () => {
  const payload: Record<string, unknown> = { url: 'https://example.com', crawlTimes: '' }
  assert.deepEqual(enrichCrawlerImportRow(payload), ['请至少配置一个抓取时间'])
})

test('rejects crawler URLs without a valid http or https host', () => {
  const payload: Record<string, unknown> = { url: 'https://', crawlTimes: '02:00' }
  assert.deepEqual(enrichCrawlerImportRow(payload), ['请输入合法的URL地址'])
})
