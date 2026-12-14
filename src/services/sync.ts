export type OutboxEntry = {
  operation_id: string;
  user_id: string;
  entity: 'categories' | 'transactions' | 'budgets';
  entity_id: string;
  action: 'upsert' | 'delete';
  payload: string;
  base_version: number;
  attempts: number;
  next_retry_at: string | null;
};

export type SyncConflict = {
  id: string;
  user_id: string;
  entity: string;
  entity_id: string;
  local_payload: string;
  remote_payload: string;
  created_at: string;
};

export function backoffDelayMs(attempts: number): number {
  const base = Math.min(60_000, 1000 * Math.pow(2, Math.max(0, attempts)));
  return base;
}

export async function invokeAppsScript<T>(
  endpoint: string,
  action: string,
  idToken: string,
  requestId: string,
  payload: object,
): Promise<{ ok: true; data: T } | { ok: false; error: { code: string; message: string; retryable: boolean } }> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, idToken, requestId, payload }),
  });
  const text = await response.text();
  const parsed = JSON.parse(text) as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string; retryable: boolean } };
  if (!response.ok && parsed.ok) {
    return {
      ok: false,
      error: { code: 'INTERNAL_ERROR', message: 'Server tidak merespons dengan benar.', retryable: true },
    };
  }
  return parsed;
}
