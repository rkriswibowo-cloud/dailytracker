const assert = require('node:assert/strict');
const { test } = require('node:test');
const { sessionRoute } = require('../src/features/auth/session-route.ts');

test('session hydration keeps all application routes behind the splash', () => {
  assert.equal(sessionRoute({ ready: false, user: {}, verified: true }), 'splash');
});

test('only a signed-in, verified account can enter the main tabs', () => {
  assert.equal(sessionRoute({ ready: true, user: null, verified: true }), 'auth');
  assert.equal(sessionRoute({ ready: true, user: {}, verified: false }), 'verify');
  assert.equal(sessionRoute({ ready: true, user: {}, verified: true }), 'tabs');
  assert.equal(sessionRoute({ ready: true, user: null, verified: false }), 'auth');
});
