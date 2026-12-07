import assert from 'node:assert/strict';
import test from 'node:test';
import { createSupabaseClient } from '../src/lib/createSupabaseClient.js';

const PROJECT_URL = 'https://test-project.supabase.co';
const ANON_KEY = 'test-anon-key';
const TEST_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'reader@users.carwed.invalid',
  app_metadata: {},
  user_metadata: { username: 'reader' },
  created_at: '2026-01-01T00:00:00.000Z',
};

function encodeBase64Url(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function makeJwt(expiresAt) {
  const header = encodeBase64Url({ alg: 'HS256', typ: 'JWT' });
  const payload = encodeBase64Url({
    exp: expiresAt,
    sub: TEST_USER.id,
    role: 'authenticated',
    aud: 'authenticated',
  });
  const signature = Buffer.from('test-signature').toString('base64url');
  return `${header}.${payload}.${signature}`;
}

function createMemoryStorage(initialEntries = []) {
  const entries = new Map(initialEntries);
  return {
    getItem(key) {
      return entries.get(key) ?? null;
    },
    setItem(key, value) {
      entries.set(key, value);
    },
    removeItem(key) {
      entries.delete(key);
    },
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('password sign-in does not immediately request a refresh token', async () => {
  const requests = [];
  const expiresIn = 3600;
  const accessToken = makeJwt(Math.floor(Date.now() / 1000) + expiresIn);
  const fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    requests.push(`${init.method ?? 'GET'} ${url.pathname}${url.search}`);

    if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') === 'password') {
      return jsonResponse({
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: expiresIn,
        refresh_token: 'test-refresh-token',
        user: TEST_USER,
      });
    }

    return jsonResponse({});
  };
  const client = createSupabaseClient(PROJECT_URL, ANON_KEY, {
    fetch,
    storage: createMemoryStorage(),
  });

  const { data, error } = await client.auth.signInWithPassword({
    email: TEST_USER.email,
    password: 'test-password',
  });
  assert.ifError(error);
  assert.ok(data.session);

  const { data: sessionData } = await client.auth.getSession();
  assert.ok(sessionData.session);
  assert.deepEqual(requests, ['POST /auth/v1/token?grant_type=password']);
});

test('a near-expiry session refreshes once and does not repeat a 429 for the same token', async () => {
  const expiresAt = Math.floor(Date.now() / 1000) + 30;
  const storedSession = {
    access_token: makeJwt(expiresAt),
    refresh_token: 'test-refresh-token',
    token_type: 'bearer',
    expires_at: expiresAt,
    user: TEST_USER,
  };
  const storage = createMemoryStorage([
    ['sb-test-project-auth-token', JSON.stringify(storedSession)],
  ]);
  const requests = [];
  const fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    requests.push(`${init.method ?? 'GET'} ${url.pathname}${url.search}`);
    return jsonResponse({
      code: 'over_request_rate_limit',
      message: 'Request rate limit reached',
    }, 429);
  };
  const client = createSupabaseClient(PROJECT_URL, ANON_KEY, { fetch, storage });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await client.auth.getSession();
    assert.ifError(error);
    assert.ok(data.session);
  }

  assert.deepEqual(requests, ['POST /auth/v1/token?grant_type=refresh_token']);
});
