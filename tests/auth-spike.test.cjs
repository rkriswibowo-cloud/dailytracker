const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');

const project = 'dailyspend-test';
const uid = 'synthetic-user';
const validClaims = {
  aud: project,
  iss: 'https://securetoken.google.com/' + project,
  sub: uid,
  exp: Math.floor(Date.now() / 1000) + 3600,
};

// Synthetic tokens and mocked Google services exercise local authorization branches.
function fixture({ status = 200, result = { users: [{ localId: uid, emailVerified: true }] } } = {}) {
  const properties = {
    FIREBASE_API_KEY: 'synthetic-key',
    FIREBASE_PROJECT_ID: project,
    SPIKE_ALLOWED_UID: uid,
  };
  let lookupCalls = 0;
  const context = createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key) => properties[key] }) },
    Utilities: {
      base64DecodeWebSafe: (value) => Buffer.from(value, 'base64url'),
      newBlob: (bytes) => ({ getDataAsString: () => bytes.toString('utf8') }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({ setMimeType: () => text }),
    },
    UrlFetchApp: {
      fetch(url, options) {
        lookupCalls++;
        assert.equal(url, 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=synthetic-key');
        assert.equal(options.followRedirects, false);
        assert.equal(typeof JSON.parse(options.payload).idToken, 'string');
        return { getResponseCode: () => status, getContentText: () => JSON.stringify(result) };
      },
    },
  });
  for (const file of ['Code.gs', 'Auth.gs']) {
    runInContext(readFileSync('backend/apps-script/' + file, 'utf8'), context);
  }
  return {
    call(overrides = {}, claims = validClaims) {
      const idToken = 'synthetic.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.signature';
      const contents = JSON.stringify({ action: 'auth.check', idToken, requestId: 'test-1', payload: {}, ...overrides });
      return JSON.parse(context.doPost({ postData: { contents } }));
    },
    raw: (contents) => JSON.parse(context.doPost({ postData: { contents } })),
    count: () => lookupCalls,
  };
}

test('returns the Firebase-confirmed UID and request ID for the verified allowlisted account', () => {
  const api = fixture();
  assert.deepEqual(api.call(), { ok: true, data: { uid }, requestId: 'test-1' });
  assert.equal(api.count(), 1);
});

test('rejects malformed JSON, oversized bodies, unsupported actions, and injected payload UIDs', () => {
  const api = fixture();
  for (const result of [
    api.raw('{'),
    api.raw('x'.repeat(8193)),
    api.call({ action: 'sync.push' }),
    api.call({ payload: { user_id: uid } }),
  ]) {
    assert.equal(result.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(api.count(), 0);
});

test('rejects missing, expired and cross-project tokens before Firebase lookup', () => {
  const api = fixture();
  for (const result of [
    api.call({ idToken: null }),
    api.call({}, { ...validClaims, exp: 1 }),
    api.call({}, { ...validClaims, aud: 'other-project' }),
    api.call({}, { ...validClaims, iss: 'https://securetoken.google.com/other-project' }),
  ]) {
    assert.equal(result.error.code, 'UNAUTHENTICATED');
  }
  assert.equal(api.count(), 0);
});

test('rejects a synthetic token with plausible claims when Firebase rejects it', () => {
  const api = fixture({ status: 400, result: { error: { message: 'INVALID_ID_TOKEN' } } });
  assert.equal(api.call().error.code, 'UNAUTHENTICATED');
  assert.equal(api.count(), 1);
});

test('denies unverified and non-allowlisted accounts and rejects disabled or mismatched lookup identity', () => {
  const unverified = fixture({ result: { users: [{ localId: uid, emailVerified: false }] } });
  assert.equal(unverified.call().error.code, 'FORBIDDEN');
  const other = fixture({ result: { users: [{ localId: 'other', emailVerified: true }] } });
  assert.equal(other.call({}, { ...validClaims, sub: 'other' }).error.code, 'FORBIDDEN');
  assert.equal(other.call().error.code, 'UNAUTHENTICATED');
  const disabled = fixture({ result: { users: [{ localId: uid, emailVerified: true, disabled: true }] } });
  assert.equal(disabled.call().error.code, 'UNAUTHENTICATED');
});

test('returns a retryable error on rate limits and hides upstream response details', () => {
  const api = fixture({ status: 429, result: { detail: 'upstream details' } });
  const result = api.call();
  assert.equal(result.error.code, 'RATE_LIMITED');
  assert.equal(result.error.retryable, true);
  assert.equal(JSON.stringify(result).includes('upstream details'), false);
});
