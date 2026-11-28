// Supabase Edge Function: telegram-reminder
// 15 dakikada bir pg_cron ile tetiklenerek kullanıcıya sabah özeti,
// zamanı gelen ilaç dozları ve yaklaşan son tarihler için Telegram mesajı gönderir.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface MedSlot {
  id: string;
  label: string;
  time: string; // HH:MM
}

function getLocalParts(timezone: string) {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const weekdayFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
  });

  const dateKey = dateFmt.format(now); // YYYY-MM-DD
  const [hh, mm] = timeFmt.format(now).split(':').map(Number);
  const totalMinutes = hh * 60 + mm;

  const weekdayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  const dayIdx = weekdayMap[weekdayFmt.format(now)] ?? 0;

  return { dateKey, totalMinutes, dayIdx };
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function diffDays(targetDate: string, todayDate: string): number {
  const t = new Date(`${targetDate}T00:00:00Z`).getTime();
  const c = new Date(`${todayDate}T00:00:00Z`).getTime();
  return Math.round((t - c) / 86400000);
}

async function sendTelegramMessage(botToken: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'Markdown',
    }),
  });
  return res.ok;
}

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase env vars' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey);

  const { data: settingsList, error } = await admin
    .from('telegram_settings')
    .select('*')
    .eq('enabled', true);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let sentCount = 0;

  for (const cfg of settingsList ?? []) {
    if (!cfg.bot_token || !cfg.chat_id) continue;

    const tz = cfg.timezone || 'Europe/Istanbul';
    const { dateKey, totalMinutes, dayIdx } = getLocalParts(tz);

    const morningMin = parseMinutes(cfg.morning_summary_time || '09:00');
    const isMorningWindow = totalMinutes >= morningMin && totalMinutes < morningMin + 15;

    const messages: string[] = [];

    // 1. Morning Summary (Deadlines + Today's overview)
    if (isMorningWindow) {
      const [{ data: meds }, { data: deadlines }, { data: tasks }] = await Promise.all([
        admin.from('medications').select('*').eq('user_id', cfg.user_id).eq('active', true),
        admin.from('deadlines').select('*').eq('user_id', cfg.user_id).eq('completed', false),
        admin.from('tasks').select('*').eq('user_id', cfg.user_id).eq('completed', false),
      ]);

      const todayMedsCount = (meds ?? []).filter((m) =>
        (m.days_of_week ?? []).includes(dayIdx)
      ).length;

      const urgentDeadlines = (deadlines ?? []).filter((d) => {
        const left = diffDays(d.due_date, dateKey);
        return left <= (d.remind_days_before ?? 3);
      });

      const todayTasks = (tasks ?? []).filter(
        (t) => t.due_date === dateKey || t.priority === 'high'
      );

      const lines = [`☀️ *Günaydın — Ritim Özeti*`, ''];
      lines.push(`💊 Bugün aktif *${todayMedsCount}* ilacın var.`);
      lines.push(`✅ Bekleyen *${todayTasks.length}* öncelikli/günlük görevin var.`);

      if (cfg.remind_deadlines && urgentDeadlines.length > 0) {
        lines.push('');
        lines.push(`📅 *Yaklaşan Tarihler:*`);
        for (const d of urgentDeadlines.slice(0, 5)) {
          const left = diffDays(d.due_date, dateKey);
          const tag = left <= 0 ? 'BUGÜN!' : `${left} gün kaldı`;
          lines.push(`• ${d.title} — _${tag}_`);
        }
      }

      messages.push(lines.join('\n'));
    }

    // 2. Medication Slot Window Check (15-min window)
    if (cfg.remind_medications) {
      const [{ data: meds }, { data: logs }] = await Promise.all([
        admin.from('medications').select('*').eq('user_id', cfg.user_id).eq('active', true),
        admin
          .from('medication_logs')
          .select('*')
          .eq('user_id', cfg.user_id)
          .eq('log_date', dateKey),
      ]);

      const dueMeds: string[] = [];
      for (const med of meds ?? []) {
        if (!(med.days_of_week ?? []).includes(dayIdx)) continue;
        const slots = (med.slots ?? []) as MedSlot[];
        for (const slot of slots) {
          const slotMin = parseMinutes(slot.time);
          const inWindow = totalMinutes >= slotMin && totalMinutes < slotMin + 15;
          if (!inWindow) continue;
          const alreadyTaken = (logs ?? []).some(
            (l) => l.medication_id === med.id && l.slot_id === slot.id
          );
          if (!alreadyTaken) {
            dueMeds.push(`• *${med.name}* (${med.dosage}) — ${slot.time}`);
          }
        }
      }

      if (dueMeds.length > 0) {
        messages.push(`💊 *İlaç Saati Hatırlatması*\n\n${dueMeds.join('\n')}`);
      }
    }

    for (const msg of messages) {
      const ok = await sendTelegramMessage(cfg.bot_token, cfg.chat_id, msg);
      if (ok) sentCount += 1;
    }
  }

  return new Response(JSON.stringify({ ok: true, sent: sentCount }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
