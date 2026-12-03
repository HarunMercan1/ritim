import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronRight,
  Pill,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatCountdownLabel,
  formatShortDate,
  formatTurkishDate,
  getDayOfWeekIndex,
  getDaysRemaining,
  getGreeting,
  getTodayKey,
} from '../lib/date';
import { canSendTelegram } from '../lib/telegram';
import { getAccent } from '../lib/styles';
import { ModuleIcon } from '../components/IconPicker';
import { ProgressRing } from '../components/ProgressRing';

export const TodayView: React.FC = () => {
  const {
    data,
    enabledModules,
    setActiveView,
    openQuickAdd,
    toggleMedicationSlot,
    isSlotTaken,
    toggleDeadlineComplete,
    toggleTaskComplete,
    postponeTaskTomorrow,
    toggleCustomItemHabitToday,
    toggleCustomItemComplete,
    sendDailyReportNow,
  } = useApp();

  const [sendingReport, setSendingReport] = useState(false);
  const telegramReady = canSendTelegram(data.telegramSettings);

  const handleSendReport = async () => {
    setSendingReport(true);
    try {
      await sendDailyReportNow();
    } finally {
      setSendingReport(false);
    }
  };

  const todayKey = getTodayKey();
  const todayDayIdx = getDayOfWeekIndex(todayKey);

  const isEnabled = (id: string) => enabledModules.some((m) => m.id === id);

  // Chronological today's medication slots
  const todayDoses = useMemo(() => {
    if (!isEnabled('medications')) return [];
    const list: {
      medId: string;
      medName: string;
      dosage: string;
      slotId: string;
      slotLabel: string;
      time: string;
      taken: boolean;
      lowStock: boolean;
      stockCount?: number;
    }[] = [];

    for (const med of data.medications) {
      if (!med.active || !med.daysOfWeek.includes(todayDayIdx)) continue;
      const lowStock =
        typeof med.stockCount === 'number' &&
        typeof med.lowStockThreshold === 'number' &&
        med.stockCount <= med.lowStockThreshold;
      for (const slot of med.slots) {
        list.push({
          medId: med.id,
          medName: med.name,
          dosage: med.dosage,
          slotId: slot.id,
          slotLabel: slot.label,
          time: slot.time,
          taken: isSlotTaken(med.id, slot.id, todayKey),
          lowStock,
          stockCount: med.stockCount,
        });
      }
    }

    return list.sort((a, b) => a.time.localeCompare(b.time));
  }, [data.medications, enabledModules, isSlotTaken, todayDayIdx, todayKey]);

  // Upcoming / overdue deadlines (next 14 days)
  const upcomingDeadlines = useMemo(() => {
    if (!isEnabled('deadlines')) return [];
    return data.deadlines
      .filter((d) => !d.completed)
      .map((d) => ({ ...d, daysLeft: getDaysRemaining(d.dueDate, todayKey) }))
      .filter((d) => d.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [data.deadlines, enabledModules, todayKey]);

  // Today's & high-priority tasks
  const todayTasks = useMemo(() => {
    if (!isEnabled('tasks')) return [];
    const relevant = data.tasks.filter(
      (t) =>
        t.dueDate === todayKey ||
        (!t.completed && t.dueDate && t.dueDate < todayKey) ||
        (!t.completed && t.priority === 'high')
    );

    return relevant.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const pWeight = { high: 0, normal: 1, low: 2 };
      return pWeight[a.priority] - pWeight[b.priority];
    });
  }, [data.tasks, enabledModules, todayKey]);

  const customModules = useMemo(
    () => enabledModules.filter((m) => m.isCustom),
    [enabledModules]
  );

  // Daily progress calculation (doses + today's tasks)
  const totalCount = todayDoses.length + todayTasks.length;
  const doneCount =
    todayDoses.filter((d) => d.taken).length +
    todayTasks.filter((t) => t.completed).length;

  const remainingDoses = todayDoses.filter((d) => !d.taken).length;
  const remainingTasks = todayTasks.filter((t) => !t.completed).length;

  const summaryLine = useMemo(() => {
    if (totalCount === 0 && upcomingDeadlines.length === 0) {
      return 'Bugün için sakin bir gün. İstediğin zaman yeni bir şey ekleyebilirsin.';
    }
    if (remainingDoses === 0 && remainingTasks === 0 && totalCount > 0) {
      return 'Bugünkü tüm dozlar ve görevler tamamlandı. Harika gidiyorsun.';
    }
    const parts: string[] = [];
    if (remainingDoses > 0) parts.push(`${remainingDoses} ilaç dozu`);
    if (remainingTasks > 0) parts.push(`${remainingTasks} görev`);
    if (upcomingDeadlines.length > 0) parts.push(`${upcomingDeadlines.length} yaklaşan tarih`);
    return `Bugün seni bekleyen ${parts.join(', ')}.`;
  }, [remainingDoses, remainingTasks, totalCount, upcomingDeadlines.length]);

  return (
    <div className="space-y-9">
      {/* Hero Header */}
      <section className="flex items-start justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <p className="hidden lg:block font-mono text-xs uppercase tracking-[0.08em] text-[#E5A95C]">
            {formatTurkishDate()}
          </p>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F3F1EC] leading-tight">
            {getGreeting()}
          </h1>
          <p className="text-sm text-[#9C988E] max-w-md leading-relaxed">
            {summaryLine}
          </p>
        </div>

        <ProgressRing completed={doneCount} total={totalCount} size={66} />
      </section>

      {/* Quick Add Trigger Bar + 1-Tap Daily Report */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="flex-1 flex items-center justify-between px-4 py-3 rounded-2xl bg-[#1A1A17] border hairline hairline-hover hover:bg-[#1E1E1A] transition-all text-left group cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm text-[#9C988E] group-hover:text-[#F3F1EC] transition-colors">
            <span className="w-6 h-6 rounded-lg bg-[#E5A95C]/15 text-[#E5A95C] flex items-center justify-center">
              <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            </span>
            Yeni ilaç, tarih veya görev ekle...
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-[#66635B] px-2 py-0.5 rounded-md bg-[#121210] border hairline">
            N
          </span>
        </button>

        {telegramReady && (
          <button
            type="button"
            disabled={sendingReport}
            onClick={handleSendReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#1A1A17] border hairline hairline-hover hover:bg-[#1E1E1A] text-xs font-medium text-[#9C988E] hover:text-[#7BB896] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#7BB896]" />
            <span>{sendingReport ? 'Gönderiliyor...' : "Günlük Raporu Telegram'a At"}</span>
          </button>
        )}
      </div>

      {/* 1. Today's Medications */}
      {isEnabled('medications') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#7BB896]" strokeWidth={1.75} />
              <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                Bugünün İlaçları
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('medications')}
              className="inline-flex items-center gap-1 text-xs text-[#9C988E] hover:text-[#F3F1EC] transition-colors cursor-pointer"
            >
              Tümü <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayDoses.length === 0 ? (
            <div className="rounded-2xl bg-[#1A1A17] border hairline px-4 py-5 text-sm text-[#66635B]">
              Bugün planlanmış ilaç dozu yok.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
              {todayDoses.map((dose) => (
                <div
                  key={`${dose.medId}-${dose.slotId}`}
                  onClick={() => toggleMedicationSlot(dose.medId, dose.slotId, todayKey)}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/70 transition-colors cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      aria-label={`${dose.medName} alındı`}
                      className={`tap-check w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        dose.taken
                          ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                          : 'border-white/[0.2] hover:border-[#7BB896]/70 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[15px] font-medium transition-colors ${
                            dose.taken
                              ? 'line-through text-[#66635B]'
                              : 'text-[#F3F1EC]'
                          }`}
                        >
                          {dose.medName}
                        </span>
                        {dose.lowStock && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E07A68]/12 text-[#E07A68] border border-[#E07A68]/20">
                            {dose.stockCount} kaldı
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9C988E] truncate">
                        {dose.dosage} · {dose.slotLabel}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`font-mono text-xs tabular-nums px-2.5 py-1 rounded-lg border shrink-0 ${
                      dose.taken
                        ? 'bg-[#121210]/50 border-white/[0.04] text-[#66635B]'
                        : 'bg-[#121210] border-white/[0.07] text-[#9C988E]'
                    }`}
                  >
                    {dose.time}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Upcoming Deadlines */}
      {isEnabled('deadlines') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#D9A45B]" strokeWidth={1.75} />
              <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                Yaklaşan Tarihler
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('calendar')}
              className="inline-flex items-center gap-1 text-xs text-[#9C988E] hover:text-[#F3F1EC] transition-colors cursor-pointer"
            >
              Takvim <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="rounded-2xl bg-[#1A1A17] border hairline px-4 py-5 text-sm text-[#66635B]">
              Önümüzdeki 14 gün içinde yaklaşan bir tarih yok.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
              {upcomingDeadlines.map((dl) => {
                const isUrgent = dl.daysLeft <= 0;
                const isSoon = dl.daysLeft > 0 && dl.daysLeft <= 3;

                const pillStyle = isUrgent
                  ? 'bg-[#E07A68]/14 text-[#E07A68] border-[#E07A68]/25'
                  : isSoon
                  ? 'bg-[#D9A45B]/14 text-[#D9A45B] border-[#D9A45B]/25'
                  : 'bg-[#121210] text-[#9C988E] border-white/[0.07]';

                return (
                  <div
                    key={dl.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleDeadlineComplete(dl.id)}
                        title="Tamamlandı olarak işaretle"
                        className="tap-check w-5 h-5 rounded-md border border-white/[0.2] hover:border-[#7BB896] hover:bg-[#7BB896]/15 flex items-center justify-center shrink-0 transition-colors cursor-pointer text-transparent hover:text-[#7BB896]"
                      >
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      </button>

                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[#F3F1EC] truncate">
                          {dl.title}
                        </p>
                        <p className="text-xs text-[#9C988E] truncate">
                          {formatShortDate(dl.dueDate)}
                          {dl.dueTime ? ` · ${dl.dueTime}` : ''} · {dl.category}
                          {dl.recurrence !== 'none'
                            ? ` · ${dl.recurrence === 'monthly' ? 'Aylık' : 'Yıllık'}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-[11px] font-medium tabular-nums px-2.5 py-1 rounded-lg border shrink-0 ${pillStyle}`}
                    >
                      {formatCountdownLabel(dl.daysLeft)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. Today's Tasks */}
      {isEnabled('tasks') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E5A95C]" strokeWidth={1.75} />
              <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                Bugünün Görevleri
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('tasks')}
              className="inline-flex items-center gap-1 text-xs text-[#9C988E] hover:text-[#F3F1EC] transition-colors cursor-pointer"
            >
              Tüm görevler <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayTasks.length === 0 ? (
            <div className="rounded-2xl bg-[#1A1A17] border hairline px-4 py-5 text-sm text-[#66635B]">
              Bugün için bekleyen görev yok.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
              {todayTasks.map((task) => {
                const priorityDot =
                  task.priority === 'high'
                    ? 'bg-[#E07A68]'
                    : task.priority === 'normal'
                    ? 'bg-[#E5A95C]'
                    : 'bg-[#66635B]';

                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/60 transition-colors group"
                  >
                    <div
                      onClick={() => toggleTaskComplete(task.id)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer select-none"
                    >
                      <button
                        type="button"
                        className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          task.completed
                            ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                            : 'border-white/[0.2] hover:border-[#E5A95C]'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </button>

                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${priorityDot}`} />
                        <span
                          className={`text-[15px] truncate transition-colors ${
                            task.completed
                              ? 'line-through text-[#66635B]'
                              : 'text-[#F3F1EC]'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                    </div>

                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => postponeTaskTomorrow(task.id)}
                        title="Yarına ertele"
                        className="inline-flex items-center gap-1 text-xs text-[#66635B] hover:text-[#E5A95C] px-2 py-1 rounded-lg hover:bg-[#121210] transition-colors shrink-0 cursor-pointer"
                      >
                        <span className="hidden sm:inline">Yarına at</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 4. Custom Modules Summary */}
      {customModules.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
            Özel Modüller
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {customModules.map((mod) => {
              const items = data.customItems.filter((i) => i.moduleId === mod.id);
              const accent = getAccent(mod.color);

              return (
                <div
                  key={mod.id}
                  className="rounded-2xl bg-[#1A1A17] border hairline p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveView(mod.id)}
                      className="flex items-center gap-2 text-sm font-medium text-[#F3F1EC] hover:text-[#E5A95C] transition-colors cursor-pointer"
                    >
                      <span className={accent.textClass}>
                        <ModuleIcon name={mod.icon} className="w-4 h-4" />
                      </span>
                      {mod.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView(mod.id)}
                      className="text-xs text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                    >
                      Aç
                    </button>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-[#66635B]">Henüz kayıt eklenmemiş.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {items.slice(0, 3).map((item) => {
                        const done =
                          mod.template === 'habit'
                            ? (item.completedDates ?? []).includes(todayKey)
                            : item.completed;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              mod.template === 'habit'
                                ? toggleCustomItemHabitToday(item.id, todayKey)
                                : toggleCustomItemComplete(item.id)
                            }
                            className="w-full flex items-center justify-between gap-2 text-left py-1 text-sm cursor-pointer group"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                  done
                                    ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                                    : 'border-white/[0.2] group-hover:border-[#E5A95C]'
                                }`}
                              >
                                {done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                              </span>
                              <span
                                className={`truncate ${
                                  done ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                                }`}
                              >
                                {item.title}
                              </span>
                            </span>
                            {mod.template === 'countdown' && item.dueDate && (
                              <span className="font-mono text-[11px] text-[#9C988E] shrink-0">
                                {formatCountdownLabel(getDaysRemaining(item.dueDate, todayKey))}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
