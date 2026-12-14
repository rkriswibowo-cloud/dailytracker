const ALLOWED_ENTITIES = ['categories', 'transactions', 'budgets'];

function handleBootstrap(uid, email) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getPrivateSpreadsheet();
    const existing = readUserRows(ss, 'users', uid)[0];
    const now = new Date().toISOString();
    if (!existing) {
      upsertSheetRow(ss, 'users', uid, 'user_id', uid, {
        user_id: uid,
        display_name: '',
        email,
        timezone: 'Asia/Jakarta',
        created_at: now,
      });
    }
    const cursor = Number(PropertiesService.getScriptProperties().getProperty('SYNC_CURSOR') || '0');
    return {
      profile: existing ? existing.record : { user_id: uid, email, timezone: 'Asia/Jakarta' },
      cursor,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleSyncPush(uid, payload) {
  const ops = Array.isArray(payload && payload.operations) ? payload.operations : [];
  if (ops.length > 50) return { error: 'VALIDATION_ERROR' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getPrivateSpreadsheet();
    const logs = readUserRows(ss, 'sync_logs', uid);
    const seenOps = new Set(logs.map((l) => String(l.record.operation_id)));
    const results = [];

    for (const op of ops) {
      if (!op || typeof op.operationId !== 'string' || !ALLOWED_ENTITIES.includes(op.entity)) {
        results.push({ operationId: op && op.operationId, status: 'VALIDATION_ERROR' });
        continue;
      }
      if (seenOps.has(op.operationId)) {
        results.push({ operationId: op.operationId, status: 'ACK_DUPLICATE' });
        continue;
      }

      const record = op.record || {};
      const entityId = String(op.entityId || record.id || '');
      if (!entityId || (record.user_id && String(record.user_id) !== uid)) {
        results.push({ operationId: op.operationId, status: 'FORBIDDEN' });
        continue;
      }

      const existing = readUserRows(ss, op.entity, uid).find((r) => String(r.record.id) === entityId);
      const currentVersion = existing ? Number(existing.record.version || 0) : 0;
      const baseVersion = Number(op.baseVersion || 0);

      if (existing && baseVersion !== currentVersion) {
        results.push({
          operationId: op.operationId,
          status: 'CONFLICT',
          remoteRecord: existing.record,
        });
        continue;
      }

      const now = new Date().toISOString();
      const nextVersion = currentVersion + 1;
      const cursor = nextMonotonicCursor();

      const nextRecord = Object.assign({}, existing ? existing.record : {}, record, {
        id: entityId,
        user_id: uid,
        version: nextVersion,
        updated_at: now,
        created_at: (existing && existing.record.created_at) || record.created_at || now,
        deleted_at: op.action === 'delete' ? (record.deleted_at || now) : (record.deleted_at || ''),
      });

      upsertSheetRow(ss, op.entity, uid, 'id', entityId, nextRecord);
      upsertSheetRow(ss, 'sync_logs', uid, 'operation_id', op.operationId, {
        operation_id: op.operationId,
        user_id: uid,
        entity: op.entity,
        entity_id: entityId,
        action: op.action || 'upsert',
        status: 'ACK',
        cursor,
        server_timestamp: now,
      });

      seenOps.add(op.operationId);
      results.push({ operationId: op.operationId, status: 'ACK', version: nextVersion, cursor });
    }

    return { data: { results } };
  } finally {
    lock.releaseLock();
  }
}

function handleSyncPull(uid, payload) {
  const ss = getPrivateSpreadsheet();
  const afterCursor = Number((payload && payload.cursor) || 0);
  const limit = Math.min(200, Math.max(1, Number((payload && payload.limit) || 100)));

  const logs = readUserRows(ss, 'sync_logs', uid)
    .filter((l) => Number(l.record.cursor || 0) > afterCursor)
    .sort((a, b) => Number(a.record.cursor) - Number(b.record.cursor));

  const slice = logs.slice(0, limit);
  const changes = [];
  let maxCursor = afterCursor;

  for (const entry of slice) {
    const entity = String(entry.record.entity);
    const entityId = String(entry.record.entity_id);
    const cursor = Number(entry.record.cursor || 0);
    if (cursor > maxCursor) maxCursor = cursor;
    const found = readUserRows(ss, entity, uid).find((r) => String(r.record.id) === entityId);
    if (found) {
      changes.push({ entity, record: found.record, cursor });
    }
  }

  return {
    changes,
    cursor: maxCursor,
    hasMore: logs.length > slice.length,
  };
}

function handleProfileUpdate(uid, email, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getPrivateSpreadsheet();
    const existing = readUserRows(ss, 'users', uid)[0];
    const now = new Date().toISOString();
    const current = existing ? existing.record : { user_id: uid, display_name: '', email, timezone: 'Asia/Jakarta', created_at: now };
    const nextProfile = {
      user_id: uid,
      display_name: typeof payload.display_name === 'string' ? payload.display_name.trim().slice(0, 80) : (current.display_name || ''),
      email: current.email || email,
      timezone: typeof payload.timezone === 'string' && payload.timezone.trim() ? payload.timezone.trim().slice(0, 64) : (current.timezone || 'Asia/Jakarta'),
      created_at: current.created_at || now,
    };
    upsertSheetRow(ss, 'users', uid, 'user_id', uid, nextProfile);
    return { profile: nextProfile };
  } finally {
    lock.releaseLock();
  }
}

function handleAccountDelete(uid) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getPrivateSpreadsheet();
    for (const name of ['transactions', 'budgets', 'categories', 'sync_logs', 'users']) {
      const sheet = ensureSheet(ss, name);
      const rows = readUserRows(ss, name, uid).sort((a, b) => b.rowIndex - a.rowIndex);
      for (const row of rows) {
        sheet.deleteRow(row.rowIndex);
      }
    }
    return { deleted: true };
  } finally {
    lock.releaseLock();
  }
}
