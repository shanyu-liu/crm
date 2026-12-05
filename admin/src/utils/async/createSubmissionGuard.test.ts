import assert from 'node:assert/strict'
import test from 'node:test'
import { createSubmissionGuard } from './createSubmissionGuard'

test('ignores concurrent submissions until the first submission settles', async () => {
  const guard = createSubmissionGuard()
  let calls = 0
  let finishSubmission!: () => void
  const submission = () => {
    calls += 1
    if (calls > 1) return Promise.resolve()
    return new Promise<void>((resolve) => {
      finishSubmission = resolve
    })
  }

  const first = guard(submission)
  const second = guard(submission)
  assert.equal(calls, 1)

  finishSubmission()
  await Promise.all([first, second])

  await guard(submission)
  assert.equal(calls, 2)
})
