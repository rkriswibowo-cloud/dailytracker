const SHEET_HEADERS = {
  users: ['user_id', 'display_name', 'email', 'timezone', 'created_at'],
  categories: ['id', 'user_id', 'name', 'type', 'icon', 'color', 'archived', 'created_at', 'updated_at', 'version', 'deleted_at'],
  transactions: ['id', 'user_id', 'type', 'amount', 'category_id', 'wallet_id', 'note', 'occurred_at', 'local_date', 'created_at', 'updated_at', 'version', 'deleted_at'],
  budgets: ['id', 'user_id', 'period', 'period_start', 'amount', 'created_at', 'updated_at', 'version', 'deleted_at'],
  sync_logs: ['operation_id', 'user_id', 'entity', 'entity_id', 'action', 'status', 'cursor', 'server_timestamp'],
};

function sanitizeCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const text = String(value);
  return /^[=+\-@\t\r]/.test(text) || /^\d{4}-\d{2}-\d{2}$/.test(text) ? `'${text}` : text;
}

function getPrivateSpreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('SPREADSHEET_ID belum dikonfigurasi.');
  return SpreadsheetApp.openById(id);
}

function ensureSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  const headers = SHEET_HEADERS[name];
  if (sheet.getLastRow() === 0 && headers) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function readUserRows(ss, name, uid) {
  const sheet = ensureSheet(ss, name);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  const uidIndex = headers.indexOf('user_id');
  const rows = [];
  for (let i = 1; i < values.length; i += 1) {
    if (String(values[i][uidIndex]) !== uid) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j += 1) {
      const cell = values[i][j];
      if (cell instanceof Date && (headers[j] === 'local_date' || headers[j] === 'period_start')) {
        obj[headers[j]] = Utilities.formatDate(cell, 'Asia/Jakarta', 'yyyy-MM-dd');
      } else {
        obj[headers[j]] = cell;
      }
    }
    rows.push({ rowIndex: i + 1, record: obj });
  }
  return rows;
}

function upsertSheetRow(ss, name, uid, idField, idValue, record) {
  const sheet = ensureSheet(ss, name);
  const headers = SHEET_HEADERS[name];
  const existing = readUserRows(ss, name, uid).find((item) => String(item.record[idField]) === String(idValue));
  const rowValues = headers.map((col) => sanitizeCell(record[col]));
  if (existing) {
    sheet.getRange(existing.rowIndex, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function nextMonotonicCursor() {
  const props = PropertiesService.getScriptProperties();
  const current = Number(props.getProperty('SYNC_CURSOR') || '0');
  const next = current + 1;
  props.setProperty('SYNC_CURSOR', String(next));
  return next;
}
