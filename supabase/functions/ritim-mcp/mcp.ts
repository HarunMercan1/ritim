// Ritim MCP sunucusu (Streamable HTTP, durumsuz, sadece JSON yanıt).
// Claude.ai'ye "özel bağlayıcı" olarak eklenir; sohbetten Ritim'e tarih ekler/listeler.
// Bağımlılık yok: Supabase'e PostgREST üzerinden doğrudan fetch ile yazar,
// böylece hem Deno (Edge Function) hem Node (yerel test) içinde çalışır.

export interface McpConfig {
  secret?: string; // URL'deki gizli anahtar (düz metin)
  secretHash?: string; // ya da anahtarın SHA-256 özeti (hex); anahtarın kendisini saklamamak için
  userId: string; // Ritim'deki Supabase kullanıcı id'si (auth.users.id)
  supabaseUrl: string;
  serviceKey: string;
  timezone?: string;
  fetchImpl?: typeof fetch;
}

const SUPPORTED_PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const CATEGORIES = ['Resmi', 'Kişisel', 'Sağlık', 'Fatura', 'Diğer'];
const RECURRENCES = ['none', 'monthly', 'yearly'];

const TOOLS = [
  {
    name: 'add_deadline',
    description:
      "Ritim uygulamasının 'Yaklaşan Tarihler' bölümüne bir tarih ekler (ör. KPSS başvuru son günü, subaylık alım sınavı, mülakat). " +
      'Başlangıç ve bitişi olan bir dönem için iki ayrı kayıt ekle (ör. "… başvuru başlangıcı" ve "… başvuru son günü"). ' +
      'Aynı başlık ve tarihte bir kayıt zaten varsa tekrar eklemez.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Kısa başlık, ör. "KPSS 2026 subay alımı başvuru son günü"' },
        due_date: { type: 'string', description: 'Tarih, YYYY-MM-DD biçiminde' },
        due_time: { type: 'string', description: 'İsteğe bağlı saat, HH:MM (24 saat)' },
        category: { type: 'string', enum: CATEGORIES, description: 'Varsayılan: Resmi' },
        recurrence: { type: 'string', enum: RECURRENCES, description: 'Tekrar: none (varsayılan), monthly, yearly' },
        remind_days_before: {
          type: 'integer',
          minimum: 0,
          maximum: 60,
          description: 'Kaç gün önce Telegram hatırlatması gelsin. Varsayılan: 3',
        },
        notes: { type: 'string', description: 'İsteğe bağlı not (kaynak, link, şartlar vb.)' },
      },
      required: ['title', 'due_date'],
    },
  },
  {
    name: 'list_deadlines',
    description:
      "Ritim'deki tarihleri listeler. Varsayılan olarak bugünden itibaren tamamlanmamış olanları, tarihe göre sıralı getirir. " +
      'Yeni tarih eklemeden önce mükerrer olup olmadığını kontrol etmek için de kullan.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Başlangıç tarihi YYYY-MM-DD (varsayılan: bugün)' },
        to: { type: 'string', description: 'Bitiş tarihi YYYY-MM-DD (isteğe bağlı)' },
        search: { type: 'string', description: 'Başlıkta geçen kelime (isteğe bağlı), ör. "KPSS"' },
        include_completed: { type: 'boolean', description: 'Tamamlananlar da gelsin mi (varsayılan: false)' },
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'Varsayılan: 50' },
      },
    },
  },
];

type Json = Record<string, unknown>;

interface DeadlineRow {
  id: string;
  title: string;
  due_date: string;
  due_time: string | null;
  category: string;
  recurrence: string;
  remind_days_before: number;
  notes: string | null;
  completed: boolean;
}

class ToolError extends Error {}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function isValidTime(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

function todayIn(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatRow(r: DeadlineRow): string {
  const parts = [`${r.due_date}${r.due_time ? ' ' + r.due_time : ''}`, r.title, r.category];
  if (r.recurrence !== 'none') parts.push(r.recurrence === 'yearly' ? 'her yıl' : 'her ay');
  if (r.completed) parts.push('tamamlandı');
  let line = `- ${parts.join(' · ')} [${r.id}]`;
  if (r.notes) line += `\n  Not: ${r.notes}`;
  return line;
}

function normalizeTitle(s: string): string {
  return s.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
}

export function createHandler(cfg: McpConfig) {
  const doFetch = cfg.fetchImpl ?? fetch;
  const tz = cfg.timezone ?? 'Europe/Istanbul';
  const restBase = `${cfg.supabaseUrl.replace(/\/$/, '')}/rest/v1`;

  function restHeaders(extra: Record<string, string> = {}): Record<string, string> {
    const h: Record<string, string> = { apikey: cfg.serviceKey, 'Content-Type': 'application/json', ...extra };
    // Eski tip (JWT) servis anahtarı Authorization başlığında da gönderilir.
    if (cfg.serviceKey.startsWith('eyJ')) h.Authorization = `Bearer ${cfg.serviceKey}`;
    return h;
  }

  async function rest(path: string, init: RequestInit = {}, extraHeaders: Record<string, string> = {}) {
    const res = await doFetch(`${restBase}${path}`, { ...init, headers: restHeaders(extraHeaders) });
    const text = await res.text();
    if (!res.ok) throw new ToolError(`Veritabanı hatası (${res.status}): ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  }

  async function addDeadline(args: Json): Promise<string> {
    const title = typeof args.title === 'string' ? args.title.trim() : '';
    if (!title) throw new ToolError('title boş olamaz.');
    if (title.length > 200) throw new ToolError('title en fazla 200 karakter olabilir.');
    if (!isValidDate(args.due_date)) throw new ToolError('due_date YYYY-MM-DD biçiminde geçerli bir tarih olmalı.');
    if (args.due_time != null && args.due_time !== '' && !isValidTime(args.due_time)) {
      throw new ToolError('due_time HH:MM biçiminde olmalı.');
    }
    const category = args.category == null ? 'Resmi' : String(args.category);
    if (!CATEGORIES.includes(category)) throw new ToolError(`category şunlardan biri olmalı: ${CATEGORIES.join(', ')}`);
    const recurrence = args.recurrence == null ? 'none' : String(args.recurrence);
    if (!RECURRENCES.includes(recurrence)) throw new ToolError(`recurrence şunlardan biri olmalı: ${RECURRENCES.join(', ')}`);
    const remind = args.remind_days_before == null ? 3 : Number(args.remind_days_before);
    if (!Number.isInteger(remind) || remind < 0 || remind > 60) {
      throw new ToolError('remind_days_before 0 ile 60 arasında bir tam sayı olmalı.');
    }
    const notes = typeof args.notes === 'string' && args.notes.trim() ? args.notes.trim() : null;

    const sameDay = (await rest(
      `/deadlines?select=id,title,due_date,due_time,category,recurrence,remind_days_before,notes,completed` +
        `&user_id=eq.${encodeURIComponent(cfg.userId)}&due_date=eq.${args.due_date}`,
    )) as DeadlineRow[];
    const dup = sameDay.find((r) => normalizeTitle(r.title) === normalizeTitle(title));
    if (dup) return `Bu kayıt zaten var, tekrar eklenmedi:\n${formatRow(dup)}`;

    const row = {
      id: `dl-${crypto.randomUUID().slice(0, 8)}`,
      user_id: cfg.userId,
      title,
      due_date: args.due_date,
      due_time: isValidTime(args.due_time) ? args.due_time : null,
      category,
      recurrence,
      remind_days_before: remind,
      notes,
      completed: false,
    };
    const inserted = (await rest('/deadlines', { method: 'POST', body: JSON.stringify(row) }, {
      Prefer: 'return=representation',
    })) as DeadlineRow[];
    return `Ritim'e eklendi:\n${formatRow(inserted[0] ?? (row as DeadlineRow))}`;
  }

  async function listDeadlines(args: Json): Promise<string> {
    const from = args.from == null || args.from === '' ? todayIn(tz) : args.from;
    if (!isValidDate(from)) throw new ToolError('from YYYY-MM-DD biçiminde olmalı.');
    if (args.to != null && args.to !== '' && !isValidDate(args.to)) throw new ToolError('to YYYY-MM-DD biçiminde olmalı.');
    const limit = args.limit == null ? 50 : Number(args.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new ToolError('limit 1 ile 200 arasında olmalı.');

    let q =
      `/deadlines?select=id,title,due_date,due_time,category,recurrence,remind_days_before,notes,completed` +
      `&user_id=eq.${encodeURIComponent(cfg.userId)}&due_date=gte.${from}`;
    if (isValidDate(args.to)) q += `&due_date=lte.${args.to}`;
    if (args.include_completed !== true) q += `&completed=is.false`;
    if (typeof args.search === 'string' && args.search.trim()) {
      const term = args.search.trim().replace(/[*,()]/g, ' ');
      q += `&title=ilike.${encodeURIComponent(`*${term}*`)}`;
    }
    q += `&order=due_date.asc,due_time.asc.nullslast&limit=${limit}`;

    const rows = (await rest(q)) as DeadlineRow[];
    if (rows.length === 0) return `${from} tarihinden itibaren kayıt bulunamadı.`;
    return `${rows.length} kayıt (${from} itibarıyla):\n${rows.map(formatRow).join('\n')}`;
  }

  async function handleRpc(msg: Json): Promise<Json | null> {
    const id = msg.id;
    const method = msg.method;
    const isNotification = id === undefined || id === null;
    const ok = (result: Json) => ({ jsonrpc: '2.0', id, result });
    const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

    if (msg.jsonrpc !== '2.0' || typeof method !== 'string') {
      return isNotification ? null : fail(-32600, 'Invalid Request');
    }
    if (isNotification) return null; // notifications/initialized vb.

    const params = (msg.params ?? {}) as Json;
    switch (method) {
      case 'initialize': {
        const requested = String(params.protocolVersion ?? '');
        return ok({
          protocolVersion: SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[1],
          capabilities: { tools: {} },
          serverInfo: { name: 'ritim', version: '1.0.0' },
          instructions:
            "Ritim kullanıcının kişisel takip uygulamasıdır. Kullanıcı sohbette KPSS, subaylık alımı, sınav, başvuru gibi bir tarihten bahsettiğinde " +
            'önce list_deadlines ile var mı bak, yoksa add_deadline ile ekle ve ne eklediğini kısaca söyle. Tarih belirsizse ekleme, sor.',
        });
      }
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS });
      case 'tools/call': {
        const name = params.name;
        const args = (params.arguments ?? {}) as Json;
        try {
          let text: string;
          if (name === 'add_deadline') text = await addDeadline(args);
          else if (name === 'list_deadlines') text = await listDeadlines(args);
          else return fail(-32602, `Bilinmeyen araç: ${String(name)}`);
          return ok({ content: [{ type: 'text', text }] });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return ok({ content: [{ type: 'text', text: message }], isError: true });
        }
      }
      default:
        return fail(-32601, `Method not found: ${method}`);
    }
  }

  return async function handler(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const pathKey = url.pathname.split('/').filter(Boolean).pop() ?? '';
    const key = url.searchParams.get('key') ?? pathKey;
    const expectedHash = cfg.secretHash?.trim().toLowerCase();
    const authorized = expectedHash
      ? key.length >= 16 && safeEqual(await sha256Hex(key), expectedHash)
      : !!cfg.secret && safeEqual(key, cfg.secret);
    if (!authorized) {
      return new Response('Not found', { status: 404 });
    }
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 });
    }

    const messages = Array.isArray(body) ? body : [body];
    const responses = (await Promise.all(messages.map((m) => handleRpc((m ?? {}) as Json)))).filter(
      (r): r is Json => r !== null,
    );
    if (responses.length === 0) return new Response(null, { status: 202 });
    return Response.json(Array.isArray(body) ? responses : responses[0]);
  };
}
