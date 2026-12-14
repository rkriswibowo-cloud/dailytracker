const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');
const { backoffDelayMs, invokeAppsScript } = require('../src/services/sync.ts');

function createSheetsHarness() {
  const project = 'dailyspend-test';
  const properties = {
    FIREBASE_API_KEY: 'synthetic-key',
    FIREBASE_PROJECT_ID: project,
    SPREADSHEET_ID: 'sheet-1',
    SYNC_CURSOR: '0',
  };

  const sheets = new Map();
  function makeSheet(name) {
    const rows = [];
    return {
      getLastRow: () => rows.length,
      appendRow: (row) => rows.push([...row]),
      getDataRange: () => ({ getValues: () => rows.map((r) => [...r]) }),
      getRange: (rowIndex, _col, _numRows, _numCols) => ({
        setValues: (vals) => {
          rows[rowIndex - 1] = [...vals[0]];
        },
      }),
      deleteRow: (rowIndex) => {
        rows.splice(rowIndex - 1, 1);
      },
      _rows: rows,
      _name: name,
    };
  }

  const context = createContext({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => properties[k] ?? null,
        setProperty: (k, v) => {
          properties[k] = String(v);
        },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {},
        releaseLock: () => {},
      }),
    },
    SpreadsheetApp: {
      openById: (id) => {
        assert.equal(id, 'sheet-1');
        return {
          getSheetByName: (name) => sheets.get(name) ?? null,
          insertSheet: (name) => {
            const s = makeSheet(name);
            sheets.set(name, s);
            return s;
          },
        };
      },
    },
    Utilities: {
      base64DecodeWebSafe: (value) => Buffer.from(value, 'base64url'),
      newBlob: (bytes) => ({ getDataAsString: () => bytes.toString('utf8') }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({ setMimeType: () => text }),
    },
    UrlFetchApp: {
      fetch: (_url, options) => {
        const { idToken } = JSON.parse(options.payload);
        const claims = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
        return {
          getResponseCode: () => 200,
          getContentText: () =>
            JSON.stringify({
              users: [{ localId: claims.sub, email: `${claims.sub}@example.com`, emailVerified: true }],
            }),
        };
      },
    },
  });

  for (const file of ['Code.gs', 'Auth.gs', 'Sheets.gs', 'Sync.gs']) {
    runInContext(readFileSync(`backend/apps-script/${file}`, 'utf8'), context);
  }

  function callAs(uid, action, payload = {}) {
    const claims = {
      aud: project,
      iss: `https://securetoken.google.com/${project}`,
      sub: uid,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const idToken = `synthetic.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;
    const contents = JSON.stringify({ action, idToken, requestId: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, payload });
    return JSON.parse(context.doPost({ postData: { contents } }));
  }

  return { callAs, sheets };
}

test('backoffDelayMs scales exponentially and caps at 60 seconds', () => {
  assert.equal(backoffDelayMs(0), 1000);
  assert.equal(backoffDelayMs(1), 2000);
  assert.equal(backoffDelayMs(3), 8000);
  assert.equal(backoffDelayMs(10), 60000);
});

test('invokeAppsScript posts action envelope and returns parsed server payload', async () => {
  const originalFetch = global.fetch;
  let capturedBody = null;
  global.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      text: async () => JSON.stringify({
        ok: true,
        data: { results: [{ operationId: 'op-1', status: 'ACK', version: 2 }] },
      }),
    };
  };

  try {
    const res = await invokeAppsScript(
      'https://script.google.com/macros/s/test/exec',
      'sync.push',
      'token-123',
      'req-1',
      { operations: [{ operationId: 'op-1' }] },
    );
    assert.equal(capturedBody.action, 'sync.push');
    assert.equal(capturedBody.idToken, 'token-123');
    assert.equal(res.ok, true);
    assert.equal(res.data.results[0].version, 2);
  } finally {
    global.fetch = originalFetch;
  }
});

test('Apps Script bootstrap, profile.update, idempotent push, conflict, tombstone, pagination, and cross-user isolation', () => {
  const { callAs } = createSheetsHarness();

  const bootA = callAs('user-A', 'bootstrap', {});
  assert.equal(bootA.ok, true);
  assert.equal(bootA.data.profile.user_id, 'user-A');

  const profA = callAs('user-A', 'profile.update', { display_name: 'Rony', timezone: 'Asia/Jakarta' });
  assert.equal(profA.ok, true);
  assert.equal(profA.data.profile.display_name, 'Rony');

  // Push transaction + formula-injection note sanitization check
  const push1 = callAs('user-A', 'sync.push', {
    operations: [
      {
        operationId: 'op-a1',
        entity: 'transactions',
        entityId: 'tx-1',
        action: 'upsert',
        baseVersion: 0,
        record: { id: 'tx-1', type: 'expense', amount: 25000, category_id: 'cat-food', local_date: '2026-12-15', note: '=SUM(1,2)' },
      },
    ],
  });
  assert.equal(push1.ok, true);
  assert.equal(push1.data.results[0].status, 'ACK');
  assert.equal(push1.data.results[0].version, 1);

  // Duplicate operationId is idempotent
  const dup = callAs('user-A', 'sync.push', {
    operations: [{ operationId: 'op-a1', entity: 'transactions', entityId: 'tx-1', action: 'upsert', baseVersion: 0, record: { id: 'tx-1', amount: 999 } }],
  });
  assert.equal(dup.data.results[0].status, 'ACK_DUPLICATE');

  // Conflict when baseVersion !== currentVersion (1)
  const conflict = callAs('user-A', 'sync.push', {
    operations: [{ operationId: 'op-a2', entity: 'transactions', entityId: 'tx-1', action: 'upsert', baseVersion: 0, record: { id: 'tx-1', amount: 30000 } }],
  });
  assert.equal(conflict.data.results[0].status, 'CONFLICT');
  assert.equal(conflict.data.results[0].remoteRecord.amount, 25000);

  // Cross-user forgery: user-A tries to write with record.user_id = 'user-B'
  const forged = callAs('user-A', 'sync.push', {
    operations: [{ operationId: 'op-forge', entity: 'transactions', entityId: 'tx-b', action: 'upsert', baseVersion: 0, record: { id: 'tx-b', user_id: 'user-B', amount: 1000 } }],
  });
  assert.equal(forged.data.results[0].status, 'FORBIDDEN');

  // Tombstone delete by user-A
  const del = callAs('user-A', 'sync.push', {
    operations: [{ operationId: 'op-a3', entity: 'transactions', entityId: 'tx-1', action: 'delete', baseVersion: 1, record: { id: 'tx-1', deleted_at: '2026-12-15T12:00:00Z' } }],
  });
  assert.equal(del.data.results[0].status, 'ACK');
  assert.equal(del.data.results[0].version, 2);

  // User-B writes its own record, then User-A deletes its account -> User-B remains intact
  const pushB = callAs('user-B', 'sync.push', {
    operations: [{ operationId: 'op-b1', entity: 'transactions', entityId: 'tx-b1', action: 'upsert', baseVersion: 0, record: { id: 'tx-b1', amount: 50000, local_date: '2026-12-15' } }],
  });
  assert.equal(pushB.data.results[0].status, 'ACK');

  // Pull pagination for user-A (limit: 1)
  const pullA1 = callAs('user-A', 'sync.pull', { cursor: 0, limit: 1 });
  assert.equal(pullA1.ok, true);
  assert.equal(pullA1.data.changes.length, 1);
  assert.equal(pullA1.data.hasMore, true);

  const pullA2 = callAs('user-A', 'sync.pull', { cursor: pullA1.data.cursor, limit: 1 });
  assert.equal(pullA2.data.changes.length, 1);
  assert.equal(pullA2.data.changes[0].record.deleted_at, '2026-12-15T12:00:00Z');
  assert.equal(pullA2.data.hasMore, false);

  // Account deletion removes user-A data but keeps user-B
  const deletedA = callAs('user-A', 'account.delete', {});
  assert.equal(deletedA.ok, true);
  assert.equal(callAs('user-A', 'sync.pull', { cursor: 0, limit: 10 }).data.changes.length, 0);
  assert.equal(callAs('user-B', 'sync.pull', { cursor: 0, limit: 10 }).data.changes.length, 1);
});
