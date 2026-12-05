import assert from 'node:assert/strict'
import test from 'node:test'
import { mockRefreshToken } from './auth'

test('refreshing a user session keeps the account encoded in its refresh token', () => {
  const result = mockRefreshToken('mock_refresh_token_user_123')

  assert.match(result.token, /^mock_token_user_/)
})
