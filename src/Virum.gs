// Run in the existing private Apps Script project alongside Code.gs.
function sincronizarVirum() {
  owner_();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Registro ocupado. Se reintentará.');
  try {
    const props = PropertiesService.getScriptProperties();
    let key = props.getProperty('virumReader');
    if (!key) {
      key = Utilities.getUuid() + Utilities.getUuid();
      props.setProperty('virumReader', key);
      console.log('Huella SHA-256 ' + virumHash_(key));
      return;
    }
    const url = 'https://qptvxwgykcaxxruixqur.supabase.co/functions/v1/virum-excel';
    const res = UrlFetchApp.fetch(url, {
      method: 'post', headers: {'X-Virum-Reader': key},
      followRedirects: false, muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) throw new Error('Lectura de Virum fallida (' + res.getResponseCode() + ').');
    const entries = JSON.parse(res.getContentText()).expenses;
    if (!Array.isArray(entries)) throw new Error('Formato de Virum inesperado.');
    const count = virumAppend_(props, entries);
    console.log('Gastos nuevos en MANEJO_GASTOS ' + count);
  } finally {
    lock.releaseLock();
  }
}

function virumHash_(key) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

function virumCheckExcel_(props) {
  const md5 = meta_(EXCEL_ID_).file.md5Checksum;
  if (!md5 || (md5 !== (props.getProperty('expectedMd5') || BASE_MD5_) && md5 !== props.getProperty('pendingMd5'))) {
    throw new Error('El Excel cambió por fuera. Revisá las dos versiones antes de sincronizar.');
  }
}

function virumAppend_(props, entries) {
  const state = props.getProperties();
  const items = entries.filter(p => p && typeof p.id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(p.id) &&
    !state['virum.' + p.id]);
  if (!items.length && !state.virumPending) {
    if (!state.virumReady) {
      virumCheckExcel_(props);
      categories_(book_());
      props.setProperty('virumReady', '1');
    }
    return 0;
  }
  virumCheckExcel_(props);
  const ss = book_(), sheet = ss.getSheetByName('Gastos'), cats = categories_(ss);
  const rows = sheet.getRange('A5:G1000').getValues();
  const seen = new Set(rows.map(r => String(r[6])));
  let first = 5;
  rows.forEach((r, i) => {
    if (r.slice(0, 5).some(v => v !== '') || r[6] !== '') first = i + 6;
  });
  const batch = [], ack = {};
  const methods = {'Débito':'Débito / Transferencia','Efectivo':'Efectivo','Crédito':'Tarjeta de crédito'};
  const aliases = {'Ahorro':'Inversión / ahorro','Otros':'Otros / imprevistos'};
  for (const item of items) {
    ack['virum.' + item.id] = '1';
    if (seen.has(item.id)) continue;
    const p = {id:item.id, date:item.date, amount:item.amount, description:item.note || '',
      payment:methods[item.method], category:aliases[item.category] || item.category};
    const serial = validate_(p, cats);
    const row = first + batch.length;
    if (row > Math.min(1000, sheet.getMaxRows())) throw new Error('Ampliá la hoja Gastos antes de continuar.');
    batch.push([serial, "'" + p.description, p.category, p.payment, p.amount,
      '=IF(A' + row + '="","",DATE(YEAR(A' + row + '),MONTH(A' + row + '),1))', p.id]);
    seen.add(p.id);
  }
  // Keep the pending marker across a lost response from Sheets or Drive.
  let pending = state.virumPending;
  if (batch.length) {
    pending = batch[batch.length - 1][6];
    props.setProperty('virumPending', pending);
    sheet.getRange(first, 1, batch.length, 1).setNumberFormat('dd/MM/yyyy');
    sheet.getRange(first, 1, batch.length, 7).setValues(batch);
    SpreadsheetApp.flush();
  }
  if (pending && seen.has(pending)) {
    sync_(pending);
    ack['virum.' + pending] = '1';
  }
  props.setProperties(ack);
  props.deleteProperty('virumPending');
  return batch.length;
}
