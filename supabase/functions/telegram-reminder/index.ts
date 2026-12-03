// Supabase Edge Function: telegram-reminder
// 15 dakikada bir pg_cron ile tetiklenerek kullanıcıya:
// 1. Zengin Sabah Özeti (günün ilaç saatleri, azalan stok, yaklaşan tarihler, görevler)
// 2. İlaç Saati Hatırlatması + 1 saat sonra hala alınmadıysa Unutulan Doz Hatırlatması
// 3. Akşam Günlük Raporu (tamamlanan/bekleyen ilaç ve görevler, ilerleme çubuğu, yarınki tarihler)
// gönderir.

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

function buildProgressBar(done: number, total: number): string {
  if (total <= 0) return '░░░░░░';
  const blocks = 6;
  const filled = Math.min(blocks, Math.max(0, Math.round((done / total) * blocks)));
  return '▓'.repeat(filled) + '░'.repeat(blocks - filled);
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

    const eveningEnabled = cfg.evening_report_enabled ?? true;
    const eveningMin = parseMinutes(cfg.evening_report_time || '21:30');
    const isEveningWindow =
      eveningEnabled && totalMinutes >= eveningMin && totalMinutes < eveningMin + 15;

    const [{ data: meds }, { data: logs }, { data: deadlines }, { data: tasks }] =
      await Promise.all([
        admin.from('medications').select('*').eq('user_id', cfg.user_id).eq('active', true),
        admin
          .from('medication_logs')
          .select('*')
          .eq('user_id', cfg.user_id)
          .eq('log_date', dateKey),
        admin.from('deadlines').select('*').eq('user_id', cfg.user_id).eq('completed', false),
        admin.from('tasks').select('*').eq('user_id', cfg.user_id),
      ]);

    const todayDoses: {
      medId: string;
      medName: string;
      dosage: string;
      slotId: string;
      slotLabel: string;
      time: string;
      slotMin: number;
      taken: boolean;
    }[] = [];

    for (const med of meds ?? []) {
      if (!(med.days_of_week ?? []).includes(dayIdx)) continue;
      const slots = (med.slots ?? []) as MedSlot[];
      for (const slot of slots) {
        const taken = (logs ?? []).some(
          (l) => l.medication_id === med.id && l.slot_id === slot.id
        );
        todayDoses.push({
          medId: med.id,
          medName: med.name,
          dosage: med.dosage,
          slotId: slot.id,
          slotLabel: slot.label,
          time: slot.time,
          slotMin: parseMinutes(slot.time),
          taken,
        });
      }
    }
    todayDoses.sort((a, b) => a.time.localeCompare(b.time));

    const lowStockMeds = (meds ?? []).filter(
      (m) =>
        typeof m.stock_count === 'number' &&
        typeof m.low_stock_threshold === 'number' &&
        m.stock_count <= m.low_stock_threshold
    );

    const messages: string[] = [];

    // 1. Rich Morning Summary
    if (isMorningWindow) {
      const urgentDeadlines = (deadlines ?? [])
        .map((d) => ({ ...d, daysLeft: diffDays(d.due_date, dateKey) }))
        .filter((d) => d.daysLeft <= (d.remind_days_before ?? 3))
        .sort((a, b) => a.daysLeft - b.daysLeft);

      const pendingTodayTasks = (tasks ?? []).filter(
        (t) =>
          !t.completed &&
          (t.due_date === dateKey ||
            (t.due_date && t.due_date < dateKey) ||
            t.priority === 'high')
      );

      const lines: string[] = [`☀️ *Günaydın — Ritim Özeti*`, ''];

      if (todayDoses.length > 0) {
        lines.push(`💊 *Bugünün İlaçları (${todayDoses.length} doz):*`);
        for (const d of todayDoses) {
          lines.push(`• ${d.time} — *${d.medName}* (${d.dosage})`);
        }
      } else {
        lines.push('💊 Bugün planlı ilacın yok.');
      }

      if (lowStockMeds.length > 0) {
        lines.push('');
        lines.push('⚠️ *Azalan İlaç Stoğu:*');
        for (const m of lowStockMeds) {
          lines.push(`• ${m.name}: *${m.stock_count} adet* kaldı`);
        }
      }

      if (cfg.remind_deadlines && urgentDeadlines.length > 0) {
        lines.push('');
        lines.push('📅 *Yaklaşan Tarihler:*');
        for (const d of urgentDeadlines.slice(0, 5)) {
          const tag =
            d.daysLeft < 0
              ? `${Math.abs(d.daysLeft)} gün geçti!`
              : d.daysLeft === 0
              ? 'BUGÜN!'
              : d.daysLeft === 1
              ? 'Yarın'
              : `${d.daysLeft} gün kaldı`;
          lines.push(`• ${d.title} — _${tag}_`);
        }
      }

      if (pendingTodayTasks.length > 0) {
        lines.push('');
        lines.push(`✅ *Bugünün Görevleri (${pendingTodayTasks.length}):*`);
        for (const t of pendingTodayTasks.slice(0, 5)) {
          lines.push(`• ${t.title}`);
        }
      }

      messages.push(lines.join('\n'));
    }

    // 2. Medication Time Reminder + 1-Hour Missed-Dose Follow-up
    if (cfg.remind_medications) {
      const dueNow: string[] = [];
      const missedFollowUp: string[] = [];

      for (const d of todayDoses) {
        if (d.taken) continue;

        if (totalMinutes >= d.slotMin && totalMinutes < d.slotMin + 15) {
          dueNow.push(`• *${d.medName}* (${d.dosage}) — ${d.time}`);
        } else if (totalMinutes >= d.slotMin + 60 && totalMinutes < d.slotMin + 75) {
          missedFollowUp.push(`• *${d.medName}* (${d.dosage}) — ${d.time} dozu bekliyor`);
        }
      }

      if (dueNow.length > 0) {
        messages.push(`💊 *İlaç Saati Hatırlatması*\n\n${dueNow.join('\n')}`);
      }
      if (missedFollowUp.length > 0) {
        messages.push(
          `⏰ *Unutulan İlaç Hatırlatması*\n\n${missedFollowUp.join('\n')}\n\n_İçtiysen uygulamadan işaretlemeyi unutma._`
        );
      }
    }

    // 3. Evening Daily Report
    if (isEveningWindow) {
      const medTakenCount = todayDoses.filter((d) => d.taken).length;
      const medTotalCount = todayDoses.length;

      const relevantTasks = (tasks ?? []).filter(
        (t) =>
          t.due_date === dateKey ||
          (!t.completed && t.due_date && t.due_date < dateKey) ||
          (!t.completed && t.priority === 'high') ||
          (t.completed && t.completed_at?.slice(0, 10) === dateKey)
      );
      const taskDoneCount = relevantTasks.filter((t) => t.completed).length;
      const taskTotalCount = relevantTasks.length;

      const totalAll = medTotalCount + taskTotalCount;
      const doneAll = medTakenCount + taskDoneCount;
      const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 100;

      const lines: string[] = [
        `🌙 *Ritim Gün Sonu Raporu*`,
        `İlerleme: \`${buildProgressBar(doneAll, totalAll)}\` *%${pct}* (${doneAll}/${totalAll})`,
        '',
      ];

      if (medTotalCount > 0) {
        lines.push(`💊 *İlaçlar (${medTakenCount}/${medTotalCount}):*`);
        for (const d of todayDoses) {
          lines.push(`${d.taken ? '✅' : '❌'} ${d.medName} (${d.time})`);
        }
      }

      if (lowStockMeds.length > 0) {
        lines.push('');
        lines.push('⚠️ *Azalan Stok:*');
        for (const m of lowStockMeds) {
          lines.push(`• ${m.name}: *${m.stock_count} adet* kaldı`);
        }
      }

      const pendingTasks = relevantTasks.filter((t) => !t.completed);
      lines.push('');
      if (taskTotalCount === 0) {
        lines.push('✅ *Görevler:* Bugün için görev yok.');
      } else if (pendingTasks.length === 0) {
        lines.push(`✅ *Görevler:* Bugünkü ${taskDoneCount} görevin tamamı bitti!`);
      } else {
        lines.push(`📝 *Kalan Görevler (${pendingTasks.length}):*`);
        for (const t of pendingTasks.slice(0, 5)) {
          lines.push(`• ${t.title}`);
        }
      }

      const tomorrowDeadlines = (deadlines ?? [])
        .map((d) => ({ ...d, daysLeft: diffDays(d.due_date, dateKey) }))
        .filter((d) => d.daysLeft === 1 || d.daysLeft <= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft);

      if (tomorrowDeadlines.length > 0) {
        lines.push('');
        lines.push('📅 *Yarın / Acil Hatırlatma:*');
        for (const d of tomorrowDeadlines.slice(0, 4)) {
          const tag = d.daysLeft <= 0 ? 'BUGÜN' : 'Yarın';
          lines.push(`• ${d.title} (_${tag}_)`);
        }
      }

      messages.push(lines.join('\n'));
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
