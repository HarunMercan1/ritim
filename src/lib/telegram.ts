import type { AppDataState, TelegramSettings } from '../types';
import {
  formatCountdownLabel,
  formatTurkishDate,
  getDayOfWeekIndex,
  getDaysRemaining,
  getTodayKey,
} from './date';

export function canSendTelegram(settings: TelegramSettings): boolean {
  return Boolean(settings.enabled && settings.botToken.trim() && settings.chatId.trim());
}

export async function sendTelegramMessage(
  settings: TelegramSettings,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  if (!settings.botToken.trim() || !settings.chatId.trim()) {
    return { ok: false, error: 'Bot Token ve Chat ID eksik.' };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${settings.botToken.trim()}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.chatId.trim(),
          text,
          parse_mode: 'Markdown',
        }),
      }
    );

    const json = (await res.json()) as { ok: boolean; description?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.description || 'Telegram API hatası' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Telegram bağlantısı kurulamadı.',
    };
  }
}

export function buildProgressBar(done: number, total: number): string {
  if (total <= 0) return '░░░░░░';
  const blocks = 6;
  const filled = Math.min(blocks, Math.max(0, Math.round((done / total) * blocks)));
  return '▓'.repeat(filled) + '░'.repeat(blocks - filled);
}

export function buildDailyReportMessage(data: AppDataState): string {
  const todayKey = getTodayKey();
  const todayDayIdx = getDayOfWeekIndex(todayKey);

  // Medications today
  const todayDoses: { name: string; time: string; taken: boolean; stock?: number; threshold?: number }[] = [];
  for (const med of data.medications) {
    if (!med.active || !med.daysOfWeek.includes(todayDayIdx)) continue;
    for (const slot of med.slots) {
      const taken = data.medicationLogs.some(
        (l) => l.medicationId === med.id && l.slotId === slot.id && l.date === todayKey
      );
      todayDoses.push({
        name: med.name,
        time: slot.time,
        taken,
        stock: med.stockCount,
        threshold: med.lowStockThreshold,
      });
    }
  }
  todayDoses.sort((a, b) => a.time.localeCompare(b.time));

  const medTakenCount = todayDoses.filter((d) => d.taken).length;
  const medTotalCount = todayDoses.length;

  // Tasks today
  const relevantTasks = data.tasks.filter(
    (t) =>
      t.dueDate === todayKey ||
      (!t.completed && t.dueDate && t.dueDate < todayKey) ||
      (!t.completed && t.priority === 'high') ||
      (t.completed && t.completedAt?.slice(0, 10) === todayKey)
  );
  const taskDoneCount = relevantTasks.filter((t) => t.completed).length;
  const taskTotalCount = relevantTasks.length;

  // Overall progress
  const totalAll = medTotalCount + taskTotalCount;
  const doneAll = medTakenCount + taskDoneCount;
  const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 100;

  const lines: string[] = [
    `📊 *Ritim Günlük Rapor* — _${formatTurkishDate()}_`,
    `İlerleme: \`${buildProgressBar(doneAll, totalAll)}\` *%${pct}* (${doneAll}/${totalAll})`,
    '',
  ];

  // Medications section
  if (medTotalCount > 0) {
    lines.push(`💊 *İlaçlar (${medTakenCount}/${medTotalCount}):*`);
    for (const d of todayDoses) {
      lines.push(`${d.taken ? '✅' : '⏳'} ${d.name} (${d.time})`);
    }
  } else {
    lines.push('💊 *İlaçlar:* Bugün planlı doz yok.');
  }

  // Low stock check
  const lowStockMeds = data.medications.filter(
    (m) =>
      m.active &&
      typeof m.stockCount === 'number' &&
      typeof m.lowStockThreshold === 'number' &&
      m.stockCount <= m.lowStockThreshold
  );
  if (lowStockMeds.length > 0) {
    lines.push('');
    lines.push('⚠️ *Azalan Stok:*');
    for (const m of lowStockMeds) {
      lines.push(`• ${m.name}: *${m.stockCount} adet* kaldı`);
    }
  }

  // Tasks section
  lines.push('');
  const pendingTasks = relevantTasks.filter((t) => !t.completed);
  if (taskTotalCount === 0) {
    lines.push('✅ *Görevler:* Bugün için görev yok.');
  } else if (pendingTasks.length === 0) {
    lines.push(`✅ *Görevler:* Bugünkü ${taskDoneCount} görevin tamamı bitti!`);
  } else {
    lines.push(`📝 *Görevler (${taskDoneCount}/${taskTotalCount}):*`);
    for (const t of pendingTasks.slice(0, 5)) {
      lines.push(`• ${t.title}`);
    }
    if (pendingTasks.length > 5) {
      lines.push(`_...ve ${pendingTasks.length - 5} görev daha_`);
    }
  }

  // Upcoming deadlines (overdue or <= 7 days)
  const urgentDeadlines = data.deadlines
    .filter((d) => !d.completed)
    .map((d) => ({ ...d, daysLeft: getDaysRemaining(d.dueDate, todayKey) }))
    .filter((d) => d.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  if (urgentDeadlines.length > 0) {
    lines.push('');
    lines.push('📅 *Yaklaşan Tarihler:*');
    for (const dl of urgentDeadlines.slice(0, 5)) {
      lines.push(`• ${dl.title} — *${formatCountdownLabel(dl.daysLeft)}*`);
    }
  }

  // Custom habit modules
  const habitModules = data.modules.filter(
    (m) => m.enabled && m.isCustom && m.template === 'habit'
  );
  if (habitModules.length > 0) {
    const habitLines: string[] = [];
    for (const mod of habitModules) {
      const items = data.customItems.filter((ci) => ci.moduleId === mod.id);
      if (items.length === 0) continue;
      const doneHabits = items.filter((ci) => (ci.completedDates ?? []).includes(todayKey)).length;
      habitLines.push(`• ${mod.name}: ${doneHabits}/${items.length}`);
    }
    if (habitLines.length > 0) {
      lines.push('');
      lines.push('✨ *Alışkanlıklar:*');
      lines.push(...habitLines);
    }
  }

  return lines.join('\n');
}

export async function notifyMedicationTaken(
  settings: TelegramSettings,
  info: {
    medName: string;
    dosage: string;
    slotLabel: string;
    slotTime: string;
    takenToday: number;
    totalToday: number;
    stockCount?: number;
    lowStockThreshold?: number;
  }
): Promise<void> {
  if (!canSendTelegram(settings) || !settings.notifyOnAction) return;

  const lines = [
    `💊 *İlaç Alındı:* ${info.medName} (${info.dosage})`,
    `🕒 ${info.slotLabel} · ${info.slotTime}  |  Bugün: *${info.takenToday}/${info.totalToday}*`,
  ];

  if (
    typeof info.stockCount === 'number' &&
    typeof info.lowStockThreshold === 'number' &&
    info.stockCount <= info.lowStockThreshold
  ) {
    lines.push(`⚠️ *Stok Uyarısı:* Sadece *${info.stockCount} adet* kaldı!`);
  }

  if (info.totalToday > 0 && info.takenToday >= info.totalToday) {
    lines.push('✨ Bugünkü tüm ilaçların tamamlandı, harika gidiyorsun!');
  }

  await sendTelegramMessage(settings, lines.join('\n'));
}

export async function notifyDeadlineCompleted(
  settings: TelegramSettings,
  info: { title: string; nextDate?: string }
): Promise<void> {
  if (!canSendTelegram(settings) || !settings.notifyOnAction) return;

  const text = info.nextDate
    ? `📅 *Tarih Tamamlandı:* ${info.title}\n🔁 Sonraki dönem: \`${info.nextDate}\``
    : `📅 *Tarih Tamamlandı:* ${info.title}`;

  await sendTelegramMessage(settings, text);
}

export async function notifyTaskCompleted(
  settings: TelegramSettings,
  info: { title: string }
): Promise<void> {
  if (!canSendTelegram(settings) || !settings.notifyOnAction) return;
  await sendTelegramMessage(settings, `✅ *Görev Tamamlandı:* ${info.title}`);
}
