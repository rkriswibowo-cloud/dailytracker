function doPost(event) {
  let requestId = null;
  try {
    const contents = event && event.postData && event.postData.contents;
    if (typeof contents !== 'string' || contents.length > 8192) {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }

    let body;
    try {
      body = JSON.parse(contents);
    } catch {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }

    if (!body || typeof body.requestId !== 'string' ||
        !/^[A-Za-z0-9-]{1,80}$/.test(body.requestId)) {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }

    requestId = body.requestId;
    const allowedActions = ['auth.check', 'bootstrap', 'sync.push', 'sync.pull', 'profile.update', 'account.delete'];
    if (!allowedActions.includes(body.action) || !body.payload ||
        typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }
    if (body.action === 'auth.check' && Object.keys(body.payload).length !== 0) {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }
    if (body.action === 'sync.push' && !Array.isArray(body.payload.operations)) {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }
    if (body.action === 'sync.pull' && typeof body.payload.cursor !== 'number') {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }
    if (body.action === 'profile.update' &&
        typeof body.payload.display_name !== 'string' &&
        typeof body.payload.timezone !== 'string') {
      return errorResponse(requestId, 'VALIDATION_ERROR');
    }

    const identity = verifyFirebaseIdentity(body.idToken);
    if (identity.error) return errorResponse(requestId, identity.error);

    if (body.action === 'auth.check') {
      return jsonResponse({ ok: true, data: { uid: identity.uid }, requestId });
    }
    if (body.action === 'bootstrap') {
      return jsonResponse({ ok: true, data: handleBootstrap(identity.uid, identity.email || ''), requestId });
    }
    if (body.action === 'sync.push') {
      const pushed = handleSyncPush(identity.uid, body.payload);
      if (pushed.error) return errorResponse(requestId, pushed.error);
      return jsonResponse({ ok: true, data: pushed.data, requestId });
    }
    if (body.action === 'sync.pull') {
      return jsonResponse({ ok: true, data: handleSyncPull(identity.uid, body.payload), requestId });
    }
    if (body.action === 'profile.update') {
      return jsonResponse({ ok: true, data: handleProfileUpdate(identity.uid, identity.email || '', body.payload), requestId });
    }
    if (body.action === 'account.delete') {
      return jsonResponse({ ok: true, data: handleAccountDelete(identity.uid), requestId });
    }

    return errorResponse(requestId, 'VALIDATION_ERROR');
  } catch {
    return errorResponse(requestId, 'INTERNAL_ERROR');
  }
}

function errorResponse(requestId, code) {
  const messages = {
    VALIDATION_ERROR: 'Permintaan tidak valid.',
    UNAUTHENTICATED: 'Sesi tidak valid.',
    FORBIDDEN: 'Akun tidak diizinkan.',
    CONFLICT: 'Terdapat konflik versi data.',
    RATE_LIMITED: 'Terlalu banyak permintaan.',
    INTERNAL_ERROR: 'Layanan verifikasi sementara tidak tersedia.',
  };
  return jsonResponse({
    ok: false,
    error: {
      code,
      message: messages[code],
      retryable: code === 'INTERNAL_ERROR' || code === 'RATE_LIMITED',
    },
    requestId,
  });
}

function jsonResponse(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
