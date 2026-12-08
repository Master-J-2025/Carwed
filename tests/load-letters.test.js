import assert from 'node:assert/strict';
import test from 'node:test';
import { loadLetters } from '../src/lib/loadLetters.js';

function createClient(results, refreshResult = {
  data: { session: { access_token: 'fresh-token', refresh_token: 'rotated-refresh-token' } },
  error: null,
}) {
  const requests = [];
  let resultIndex = 0;
  let refreshCalls = 0;
  const client = {
    from(table) {
      assert.equal(table, 'letters');
      return {
        select(columns) {
          assert.equal(columns, '*');
          return {
            order(column, options) {
              assert.equal(column, 'created_at');
              assert.deepEqual(options, { ascending: false });
              requests.push(resultIndex);
              return Promise.resolve(results[resultIndex++]);
            },
          };
        },
      };
    },
    auth: {
      async refreshSession() {
        refreshCalls += 1;
        return refreshResult;
      },
    },
  };

  return { client, requests, get refreshCalls() { return refreshCalls; } };
}

test('refreshes an expired JWT once and retries loading letters', async () => {
  const letters = [{ id: 'letter-1', title: 'Carta' }];
  const harness = createClient([
    { data: null, error: { code: 'PGRST301', message: 'JWT expired' } },
    { data: letters, error: null },
  ]);

  const result = await loadLetters(harness.client);

  assert.deepEqual(result, { data: letters, error: null });
  assert.equal(harness.refreshCalls, 1);
  assert.deepEqual(harness.requests, [0, 1]);
});

test('does not refresh or retry authorization errors unrelated to JWT expiry', async () => {
  const error = { code: '42501', message: 'permission denied for table letters' };
  const harness = createClient([{ data: null, error }]);

  const result = await loadLetters(harness.client);

  assert.equal(result.error, error);
  assert.equal(harness.refreshCalls, 0);
  assert.deepEqual(harness.requests, [0]);
});

test('reports refresh failures clearly without retrying the letters query', async () => {
  const harness = createClient(
    [{ data: null, error: { code: 'PGRST301', message: 'JWT expired' } }],
    { data: { session: null }, error: { message: 'refresh token rate limited' } },
  );

  const result = await loadLetters(harness.client);

  assert.match(result.error.message, /La sesión expiró y no se pudo renovar/);
  assert.match(result.error.message, /rate limited/);
  assert.equal(harness.refreshCalls, 1);
  assert.deepEqual(harness.requests, [0]);
});
