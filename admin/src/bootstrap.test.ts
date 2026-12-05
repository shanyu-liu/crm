import assert from 'node:assert/strict'
import test from 'node:test'

import { bootstrapApplication } from './bootstrap'

test('registers mock routes before starting the application', async () => {
  const calls: string[] = []

  await bootstrapApplication(
    true,
    async () => {
      await Promise.resolve()
      calls.push('mock-ready')
    },
    () => calls.push('app-started'),
    (error) => {
      throw error
    }
  )

  assert.deepEqual(calls, ['mock-ready', 'app-started'])
})

test('reports mock initialization errors instead of leaving startup unhandled', async () => {
  const startupError = new Error('mock initialization failed')
  let started = false
  let reported: unknown

  await bootstrapApplication(
    true,
    async () => {
      throw startupError
    },
    () => {
      started = true
    },
    (error) => {
      reported = error
    }
  )

  assert.equal(started, false)
  assert.equal(reported, startupError)
})
