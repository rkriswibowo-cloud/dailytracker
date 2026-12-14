function verifyFirebaseIdentity(idToken) {
  if (typeof idToken !== 'string' || idToken.length > 4096 ||
      !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken)) {
    return { error: 'UNAUTHENTICATED' };
  }

  const properties = PropertiesService.getScriptProperties();
  const apiKey = properties.getProperty('FIREBASE_API_KEY');
  const projectId = properties.getProperty('FIREBASE_PROJECT_ID');
  const allowedUid = properties.getProperty('SPIKE_ALLOWED_UID');
  if (!apiKey || !projectId) return { error: 'INTERNAL_ERROR' };

  const claims = readTokenClaims(idToken);
  if (!claims || claims.aud !== projectId ||
      claims.iss !== 'https://securetoken.google.com/' + projectId ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) {
    return { error: 'UNAUTHENTICATED' };
  }

  const response = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken }),
      muteHttpExceptions: true,
      followRedirects: false,
    },
  );

  const status = response.getResponseCode();
  if (status === 429) return { error: 'RATE_LIMITED' };
  const result = JSON.parse(response.getContentText());
  if (status !== 200) {
    const code = result.error && result.error.message;
    const rejected = ['INVALID_ID_TOKEN', 'TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND'];
    return { error: rejected.includes(code) ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR' };
  }

  // The decoded claims are preliminary. Firebase must validate the original token.
  const user = result.users && result.users.length === 1 && result.users[0];
  if (!user || user.localId !== claims.sub || user.disabled === true) {
    return { error: 'UNAUTHENTICATED' };
  }
  if (user.emailVerified !== true) return { error: 'FORBIDDEN' };
  if (allowedUid && user.localId !== allowedUid) return { error: 'FORBIDDEN' };
  return { uid: user.localId, email: user.email || '' };
}

function readTokenClaims(idToken) {
  try {
    const payload = idToken.split('.')[1];
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const bytes = Utilities.base64DecodeWebSafe(padded);
    return JSON.parse(Utilities.newBlob(bytes).getDataAsString('UTF-8'));
  } catch {
    return null;
  }
}
