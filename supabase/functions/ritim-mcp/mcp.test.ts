// Yerel test: Claude.ai'nin bağlayıcıya yaptığı çağrı sırasını taklit eder.
// Çalıştırma: node --experimental-strip-types supabase/functions/ritim-mcp/mcp.test.ts
// Supabase yerine bellekte çalışan basit bir PostgREST taklidi kullanır.

import { createHandler } from './mcp.ts';

const USER = '11111111-2222-3333-4444-555555555555';
const SECRET = 'test-secret-abc-123456';
const db: Record<string, unknown>[] = [
  { id: 'dl-old', user_id: USER, title: 'Elektrik faturası', due_date: '2020-01-01', due_time: null, category: 'Fatura', recurrence: 'none', remind_days_before: 3, notes: null, completed: false },
  { id: 'dl-other', user_id: 'someone-else', title: 'Başkasının KPSS kaydı', due_date: '2099-01-01', due_time: null, category: 'Resmi', recurrence: 'none', remind_days_before: 3, notes: null, completed: false },
];
const seenRequests: string[] = [];

const fakeFetch = (async (input: string, init: RequestInit = {}) => {
  const url = new URL(input);
  const headers = init.headers as Record<string, string>;
  seenRequests.push(`${init.method ?? 'GET'} ${url.pathname}${url.search}`);
  if (headers.apikey !== 'svc-key') return new Response('no key', { status: 401 });
  if (init.method === 'POST') {
    const row = JSON.parse(String(init.body));
    db.push({ created_at: new Date().toISOString(), ...row });
    return new Response(JSON.stringify([row]), { status: 201 });
  }
  let rows = db.slice();
  for (const [k, v] of url.searchParams.entries()) {
    if (['select', 'order', 'limit'].includes(k)) continue;
    const [op, ...rest] = v.split('.');
    const val = rest.join('.');
    rows = rows.filter((r) => {
      const cell = r[k];
      if (op === 'eq') return String(cell) === val;
      if (op === 'gte') return String(cell) >= val;
      if (op === 'lte') return String(cell) <= val;
      if (op === 'is') return String(cell) === val;
      if (op === 'ilike') {
        const needle = val.replace(/\*/g, '').toLocaleLowerCase('tr-TR');
        return String(cell).toLocaleLowerCase('tr-TR').includes(needle);
      }
      throw new Error(`bilinmeyen operatör ${op}`);
    });
  }
  rows.sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  return new Response(JSON.stringify(rows), { status: 200 });
}) as typeof fetch;

const handler = createHandler({ secret: SECRET, userId: USER, supabaseUrl: 'https://fake.supabase.co', serviceKey: 'svc-key', fetchImpl: fakeFetch });
const BASE = `https://fake.supabase.co/functions/v1/ritim-mcp/${SECRET}`;

let nextId = 1;
async function rpc(method: string, params?: unknown, url = BASE) {
  const res = await handler(new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }) }));
  return { status: res.status, body: res.status === 200 ? await res.json() : await res.text() };
}
async function call(name: string, args: unknown) {
  const r = await rpc('tools/call', { name, arguments: args });
  return r.body.result as { content: { text: string }[]; isError?: boolean };
}

let failures = 0;
function check(label: string, cond: boolean, detail?: unknown) {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${label}`);
  if (!cond) {
    failures++;
    if (detail !== undefined) console.log('     ->', typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
}

// 1. Bağlantı kurulumu (Claude.ai'nin yaptığı sırayla)
const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '0' } });
check('initialize 200 ve protokol sürümü eşleşiyor', init.status === 200 && init.body.result.protocolVersion === '2025-06-18', init.body);
const notif = await handler(new Request(BASE, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) }));
check('notifications/initialized -> 202', notif.status === 202);
const tools = await rpc('tools/list');
check('tools/list iki araç döndürüyor', tools.body.result.tools.map((t: { name: string }) => t.name).join(',') === 'add_deadline,list_deadlines');

// 2. Güvenlik
check('yanlış anahtar -> 404', (await rpc('ping', undefined, 'https://fake.supabase.co/functions/v1/ritim-mcp/yanlis')).status === 404);
check('anahtarsız -> 404', (await rpc('ping', undefined, 'https://fake.supabase.co/functions/v1/ritim-mcp')).status === 404);
check('?key= ile de çalışıyor', (await rpc('ping', undefined, `https://fake.supabase.co/functions/v1/ritim-mcp?key=${SECRET}`)).status === 200);
check('GET -> 405', (await handler(new Request(BASE))).status === 405);

// 3. Gerçek kullanım: önce listele, sonra ekle
const empty = await call('list_deadlines', { search: 'KPSS' });
check('başkasının kaydı ve geçmiş tarih listede yok', !empty.isError && empty.content[0].text.includes('bulunamadı'), empty.content[0].text);

const add1 = await call('add_deadline', { title: 'KPSS 2027 subay alımı başvuru son günü', due_date: '2027-03-29', due_time: '23:59', notes: 'MSB kariyer kapısı' });
check('KPSS tarihi eklendi', !add1.isError && add1.content[0].text.startsWith("Ritim'e eklendi"), add1.content[0].text);
const added = db.find((r) => r.title === 'KPSS 2027 subay alımı başvuru son günü');
check('satır uygulamanın beklediği biçimde', !!added && added.user_id === USER && /^dl-[0-9a-f]{8}$/.test(String(added.id)) && added.category === 'Resmi' && added.recurrence === 'none' && added.remind_days_before === 3 && added.completed === false && added.due_time === '23:59', added);

const add2 = await call('add_deadline', { title: '  kpss 2027 SUBAY alımı   başvuru son günü ', due_date: '2027-03-29' });
check('aynı başlık farklı yazımla tekrar eklenmiyor', !add2.isError && add2.content[0].text.includes('zaten var'), add2.content[0].text);
check('veritabanında tek kayıt', db.filter((r) => r.due_date === '2027-03-29').length === 1);

const add3 = await call('add_deadline', { title: 'Sağlık raporu randevusu', due_date: '2027-02-10', category: 'Sağlık', remind_days_before: 1 });
check('ikinci kayıt eklendi', !add3.isError);

// 4. Hatalı girişler kayıt oluşturmamalı
const before = db.length;
for (const [label, args] of [
  ['geçersiz tarih', { title: 'x', due_date: '2027-02-30' }],
  ['yanlış biçim', { title: 'x', due_date: '29.03.2027' }],
  ['boş başlık', { title: '  ', due_date: '2027-03-01' }],
  ['olmayan kategori', { title: 'x', due_date: '2027-03-01', category: 'KPSS' }],
  ['geçersiz saat', { title: 'x', due_date: '2027-03-01', due_time: '25:00' }],
] as const) {
  const r = await call('add_deadline', args);
  check(`hata: ${label}`, r.isError === true, r.content[0].text);
}
check('hatalı girişler kayıt oluşturmadı', db.length === before);

// 5. Listeleme
const list = await call('list_deadlines', {});
const text = list.content[0].text;
check('liste tarih sırasında ve iki kayıt içeriyor', text.startsWith('2 kayıt') && text.indexOf('Sağlık raporu') < text.indexOf('KPSS 2027'), text);
const search = await call('list_deadlines', { search: 'kpss' });
check('arama küçük harfle çalışıyor', search.content[0].text.startsWith('1 kayıt'), search.content[0].text);
const ranged = await call('list_deadlines', { from: '2027-01-01', to: '2027-02-28' });
check('tarih aralığı filtresi', ranged.content[0].text.startsWith('1 kayıt') && ranged.content[0].text.includes('Sağlık'), ranged.content[0].text);
check('tüm sorgular kullanıcı id ile sınırlı', seenRequests.filter((s) => s.startsWith('GET')).every((s) => s.includes(`user_id=eq.${USER}`)));

// Özet (hash) ile doğrulama
const { createHash } = await import('node:crypto');
const hashed = createHandler({ secretHash: createHash('sha256').update(SECRET).digest('hex'), userId: USER, supabaseUrl: 'https://fake.supabase.co', serviceKey: 'svc-key', fetchImpl: fakeFetch });
const ping = (u: string) => hashed(new Request(u, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) }));
check('hash ile doğru anahtar -> 200', (await ping(BASE)).status === 200);
check('hash ile yanlış anahtar -> 404', (await ping('https://fake.supabase.co/functions/v1/ritim-mcp/test-secret-abd-123456')).status === 404);

const unknown = await rpc('tools/call', { name: 'sil', arguments: {} });
check('bilinmeyen araç -> JSON-RPC hatası', unknown.body.error?.code === -32602);

console.log('\nÖrnek liste çıktısı:\n' + text);
console.log(failures === 0 ? '\nTÜM KONTROLLER GEÇTİ' : `\n${failures} KONTROL BAŞARISIZ`);
if (failures) process.exit(1);
