import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Pill,
  Plus,
  Repeat,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatCountdownLabel,
  formatMonthYear,
  formatTurkishDate,
  getDayOfWeekIndex,
  getDaysRemaining,
  getMonthGridDays,
  getTodayKey,
  matchesDeadlineOnDate,
  parseDateKey,
  TURKISH_DAYS_SHORT,
} from '../lib/date';
import type { CustomItem, Deadline, Medication, MedicationSlot, TaskItem } from '../types';

type CalendarFilter = 'all' | 'deadlines' | 'tasks' | 'medications';

interface DayDeadlineEntry {
  deadline: Deadline;
  kind: 'exact' | 'projected';
}

interface DayDoseEntry {
  med: Medication;
  slot: MedicationSlot;
  taken: boolean;
}

export const CalendarView: React.FC = () => {
  const {
    data,
    enabledModules,
    openQuickAdd,
    toggleMedicationSlot,
    isSlotTaken,
    toggleDeadlineComplete,
    toggleTaskComplete,
    postponeTaskTomorrow,
    toggleCustomItemComplete,
  } = useApp();

  const todayKey = getTodayKey();
  const initialDate = parseDateKey(todayKey);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [filter, setFilter] = useState<CalendarFilter>('all');

  const isEnabled = (id: string) => enabledModules.some((m) => m.id === id);
  const medsEnabled = isEnabled('medications');
  const deadlinesEnabled = isEnabled('deadlines');
  const tasksEnabled = isEnabled('tasks');

  const customCountdownModules = useMemo(
    () => enabledModules.filter((m) => m.isCustom && m.template === 'countdown'),
    [enabledModules]
  );

  const gridDays = useMemo(
    () => getMonthGridDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = parseDateKey(todayKey);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayKey);
  };

  const handleSelectDay = (dateKey: string, inCurrentMonth: boolean) => {
    setSelectedDate(dateKey);
    if (!inCurrentMonth) {
      const d = parseDateKey(dateKey);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  };

  // Pre-compute items per dateKey for the visible grid
  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        deadlines: DayDeadlineEntry[];
        tasks: TaskItem[];
        customCountdowns: { item: CustomItem; moduleName: string }[];
        medTotal: number;
        medTaken: number;
      }
    >();

    for (const cell of gridDays) {
      const dk = cell.dateKey;
      const dayDeadlines: DayDeadlineEntry[] = [];

      if (deadlinesEnabled && (filter === 'all' || filter === 'deadlines')) {
        for (const dl of data.deadlines) {
          const match = matchesDeadlineOnDate(dl, dk);
          if (match) {
            dayDeadlines.push({ deadline: dl, kind: match });
          }
        }
      }

      const dayTasks: TaskItem[] =
        tasksEnabled && (filter === 'all' || filter === 'tasks')
          ? data.tasks.filter((t) => t.dueDate === dk)
          : [];

      const dayCustom: { item: CustomItem; moduleName: string }[] = [];
      if (filter === 'all') {
        for (const mod of customCountdownModules) {
          for (const ci of data.customItems) {
            if (ci.moduleId === mod.id && ci.dueDate === dk) {
              dayCustom.push({ item: ci, moduleName: mod.name });
            }
          }
        }
      }

      let medTotal = 0;
      let medTaken = 0;
      if (medsEnabled && (filter === 'all' || filter === 'medications')) {
        const dayIdx = getDayOfWeekIndex(dk);
        for (const med of data.medications) {
          if (!med.active || !med.daysOfWeek.includes(dayIdx)) continue;
          for (const slot of med.slots) {
            medTotal += 1;
            if (isSlotTaken(med.id, slot.id, dk)) {
              medTaken += 1;
            }
          }
        }
      }

      map.set(dk, {
        deadlines: dayDeadlines,
        tasks: dayTasks,
        customCountdowns: dayCustom,
        medTotal,
        medTaken,
      });
    }

    return map;
  }, [
    customCountdownModules,
    data.customItems,
    data.deadlines,
    data.medications,
    data.tasks,
    deadlinesEnabled,
    filter,
    gridDays,
    isSlotTaken,
    medsEnabled,
    tasksEnabled,
  ]);

  // Month summary stats (only days in current month)
  const monthStats = useMemo(() => {
    let deadlineCount = 0;
    let taskCount = 0;
    for (const cell of gridDays) {
      if (!cell.inCurrentMonth) continue;
      const entry = dayDataMap.get(cell.dateKey);
      if (!entry) continue;
      deadlineCount += entry.deadlines.filter((d) => !d.deadline.completed).length;
      taskCount += entry.tasks.filter((t) => !t.completed).length;
    }
    return { deadlineCount, taskCount };
  }, [dayDataMap, gridDays]);

  // Selected day detailed data (independent of filter? Let's respect filter or show all enabled so clicking a day is always complete — actually respecting filter makes filter intuitive, or showing all when 'all'!)
  const selectedDetails = useMemo(() => {
    const dayDeadlines: DayDeadlineEntry[] = [];
    if (deadlinesEnabled && (filter === 'all' || filter === 'deadlines')) {
      for (const dl of data.deadlines) {
        const match = matchesDeadlineOnDate(dl, selectedDate);
        if (match) dayDeadlines.push({ deadline: dl, kind: match });
      }
    }

    const dayTasks: TaskItem[] =
      tasksEnabled && (filter === 'all' || filter === 'tasks')
        ? data.tasks
            .filter((t) => t.dueDate === selectedDate)
            .sort((a, b) => Number(a.completed) - Number(b.completed))
        : [];

    const dayDoses: DayDoseEntry[] = [];
    if (medsEnabled && (filter === 'all' || filter === 'medications')) {
      const dayIdx = getDayOfWeekIndex(selectedDate);
      for (const med of data.medications) {
        if (!med.active || !med.daysOfWeek.includes(dayIdx)) continue;
        for (const slot of med.slots) {
          dayDoses.push({
            med,
            slot,
            taken: isSlotTaken(med.id, slot.id, selectedDate),
          });
        }
      }
      dayDoses.sort((a, b) => a.slot.time.localeCompare(b.slot.time));
    }

    const dayCustom: { item: CustomItem; moduleName: string }[] = [];
    if (filter === 'all') {
      for (const mod of customCountdownModules) {
        for (const ci of data.customItems) {
          if (ci.moduleId === mod.id && ci.dueDate === selectedDate) {
            dayCustom.push({ item: ci, moduleName: mod.name });
          }
        }
      }
    }

    return { dayDeadlines, dayTasks, dayDoses, dayCustom };
  }, [
    customCountdownModules,
    data.customItems,
    data.deadlines,
    data.medications,
    data.tasks,
    deadlinesEnabled,
    filter,
    isSlotTaken,
    medsEnabled,
    selectedDate,
    tasksEnabled,
  ]);

  const selectedDaysDiff = getDaysRemaining(selectedDate, todayKey);
  const selectedIsFuture = selectedDate > todayKey;
  const hasAnySelectedItems =
    selectedDetails.dayDeadlines.length > 0 ||
    selectedDetails.dayTasks.length > 0 ||
    selectedDetails.dayDoses.length > 0 ||
    selectedDetails.dayCustom.length > 0;

  return (
    <div className="space-y-6">
      {/* Header & Month Controls */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#E5A95C]">
            Genel Bakış
          </p>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F3F1EC] leading-tight">
            {formatMonthYear(viewYear, viewMonth)}
          </h1>
          <p className="text-sm text-[#9C988E]">
            {monthStats.deadlineCount === 0 && monthStats.taskCount === 0
              ? 'Bu ay için bekleyen tarih veya görev görünmüyor.'
              : `Bu ay ${monthStats.deadlineCount} tarih · ${monthStats.taskCount} bekleyen görev`}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#1A1A17] border hairline self-start sm:self-auto">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Önceki ay"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#22221E] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="px-3 h-8 rounded-lg text-xs font-medium text-[#F3F1EC] hover:bg-[#22221E] transition-colors cursor-pointer"
          >
            Bugün
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Sonraki ay"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#22221E] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Filter Bar & Subtle Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#1A1A17] border hairline">
          {(
            [
              { id: 'all', label: 'Tümü' },
              { id: 'deadlines', label: 'Tarihler' },
              { id: 'tasks', label: 'Görevler' },
              { id: 'medications', label: 'İlaçlar' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#22221E] text-[#F3F1EC]'
                  : 'text-[#9C988E] hover:text-[#F3F1EC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-4 text-[11px] text-[#9C988E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D9A45B]" />
            Tarih
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#E5A95C]" />
            Görev
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#7BB896]" />
            İlaç Uyumu
          </span>
        </div>
      </div>

      {/* Monthly Calendar Grid */}
      <section className="rounded-2xl bg-[#1A1A17] border hairline overflow-hidden">
        {/* Weekday Header */}
        <div className="grid grid-cols-7 border-b hairline bg-[#161613]/70">
          {TURKISH_DAYS_SHORT.map((dayName) => (
            <div
              key={dayName}
              className="py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635B]"
            >
              {dayName}
            </div>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7">
          {gridDays.map((cell, idx) => {
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDate;
            const entry = dayDataMap.get(cell.dateKey);

            const deadlines = entry?.deadlines ?? [];
            const tasks = entry?.tasks ?? [];
            const customCountdowns = entry?.customCountdowns ?? [];
            const medTotal = entry?.medTotal ?? 0;
            const medTaken = entry?.medTaken ?? 0;

            const isPastOrToday = cell.dateKey <= todayKey;
            const allMedsDone = medTotal > 0 && medTaken >= medTotal;
            const someMedsDone = medTaken > 0 && medTaken < medTotal;

            // Combine desktop chips (deadlines first, then tasks, then custom)
            const desktopChips: {
              id: string;
              label: string;
              className: string;
            }[] = [];

            for (const dl of deadlines) {
              const daysLeft = getDaysRemaining(dl.deadline.dueDate, todayKey);
              const isUrgent = !dl.deadline.completed && dl.kind === 'exact' && daysLeft <= 0;
              const projectedBorder =
                dl.kind === 'projected' ? 'border-dashed' : 'border-solid';

              desktopChips.push({
                id: `dl-${dl.deadline.id}-${cell.dateKey}`,
                label: dl.deadline.title,
                className: dl.deadline.completed
                  ? 'bg-white/[0.04] text-[#66635B] line-through border-transparent'
                  : isUrgent
                  ? `bg-[#E07A68]/15 text-[#E07A68] border ${projectedBorder} border-[#E07A68]/30`
                  : `bg-[#D9A45B]/14 text-[#D9A45B] border ${projectedBorder} border-[#D9A45B]/25`,
              });
            }

            for (const t of tasks) {
              desktopChips.push({
                id: `task-${t.id}`,
                label: t.title,
                className: t.completed
                  ? 'bg-white/[0.04] text-[#66635B] line-through border-transparent'
                  : 'bg-[#E5A95C]/12 text-[#F3F1EC] border border-[#E5A95C]/20',
              });
            }

            for (const c of customCountdowns) {
              desktopChips.push({
                id: `ci-${c.item.id}`,
                label: c.item.title,
                className: c.item.completed
                  ? 'bg-white/[0.04] text-[#66635B] line-through border-transparent'
                  : 'bg-[#7DA3C4]/14 text-[#7DA3C4] border border-[#7DA3C4]/25',
              });
            }

            const visibleChips = desktopChips.slice(0, 2);
            const extraCount = desktopChips.length - visibleChips.length;

            // Mobile dots
            const mobileDots: string[] = [];
            if (deadlines.some((d) => !d.deadline.completed && d.kind === 'exact' && getDaysRemaining(d.deadline.dueDate, todayKey) <= 0)) {
              mobileDots.push('bg-[#E07A68]');
            } else if (deadlines.length > 0) {
              mobileDots.push('bg-[#D9A45B]');
            }
            if (tasks.some((t) => !t.completed)) {
              mobileDots.push('bg-[#E5A95C]');
            }
            if (customCountdowns.length > 0) {
              mobileDots.push('bg-[#7DA3C4]');
            }
            if (medsEnabled && isPastOrToday && medTotal > 0 && (filter === 'all' || filter === 'medications')) {
              if (allMedsDone) mobileDots.push('bg-[#7BB896]');
              else if (someMedsDone) mobileDots.push('bg-[#7BB896]/55');
            }

            const borderRight = (idx + 1) % 7 !== 0 ? 'border-r' : '';
            const borderBottom = idx < gridDays.length - 7 ? 'border-b' : '';

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => handleSelectDay(cell.dateKey, cell.inCurrentMonth)}
                className={`group relative text-left p-1.5 sm:p-2 min-h-[54px] sm:min-h-[96px] flex flex-col justify-between transition-colors cursor-pointer ${borderRight} ${borderBottom} border-white/[0.05] ${
                  isSelected
                    ? 'bg-[#22221E] ring-1 ring-inset ring-[#E5A95C]/55 z-10'
                    : 'hover:bg-[#22221E]/55'
                } ${!cell.inCurrentMonth ? 'opacity-35' : ''}`}
              >
                {/* Top row: Day number + Desktop Medication dot */}
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-xs tabular-nums transition-colors ${
                      isToday
                        ? 'bg-[#E5A95C] text-[#121210] font-semibold'
                        : isSelected
                        ? 'text-[#F3F1EC] font-medium'
                        : 'text-[#9C988E] group-hover:text-[#F3F1EC]'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {/* Desktop medication status dot */}
                  {medsEnabled &&
                    isPastOrToday &&
                    medTotal > 0 &&
                    (filter === 'all' || filter === 'medications') && (
                      <span
                        title={`İlaçlar: ${medTaken}/${medTotal}`}
                        className={`hidden sm:inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                          allMedsDone
                            ? 'bg-[#7BB896]'
                            : someMedsDone
                            ? 'bg-[#E5A95C]'
                            : isToday
                            ? 'border border-white/25'
                            : 'bg-white/[0.1]'
                        }`}
                      />
                    )}
                </div>

                {/* Desktop Event Chips */}
                <div className="hidden sm:flex flex-col gap-1 mt-1.5 w-full min-w-0">
                  {visibleChips.map((chip) => (
                    <span
                      key={chip.id}
                      className={`block w-full truncate text-[11px] leading-tight px-1.5 py-0.5 rounded-md ${chip.className}`}
                    >
                      {chip.label}
                    </span>
                  ))}
                  {extraCount > 0 && (
                    <span className="text-[10px] font-mono text-[#66635B] px-1">
                      +{extraCount} daha
                    </span>
                  )}
                </div>

                {/* Mobile Dots */}
                <div className="flex sm:hidden items-center justify-center gap-1 mt-1 min-h-[8px] w-full">
                  {mobileDots.slice(0, 4).map((dotClass, dIdx) => (
                    <span key={dIdx} className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Detail Panel */}
      <section className="rounded-2xl bg-[#1A1A17] border hairline p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b hairline">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-semibold text-[#F3F1EC]">
              {formatTurkishDate(parseDateKey(selectedDate))}
            </h2>
            <span
              className={`font-mono text-[11px] font-medium tabular-nums px-2 py-0.5 rounded-md border ${
                selectedDaysDiff === 0
                  ? 'bg-[#E5A95C]/15 text-[#E5A95C] border-[#E5A95C]/30'
                  : 'bg-[#121210] text-[#9C988E] border-white/[0.07]'
              }`}
            >
              {formatCountdownLabel(selectedDaysDiff)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {deadlinesEnabled && (
              <button
                type="button"
                onClick={() => openQuickAdd('deadlines', selectedDate)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#F3F1EC] hover:border-[#D9A45B]/45 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#D9A45B]" />
                Tarih
              </button>
            )}
            {tasksEnabled && (
              <button
                type="button"
                onClick={() => openQuickAdd('tasks', selectedDate)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E5A95C] text-[#121210] text-xs font-semibold hover:bg-[#ebb66f] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
                Görev
              </button>
            )}
          </div>
        </div>

        {!hasAnySelectedItems ? (
          <p className="text-sm text-[#66635B] py-2">
            Bu gün için planlanmış bir tarih, görev veya doz görünmüyor.
          </p>
        ) : (
          <div className="space-y-5">
            {/* Deadlines on selected day */}
            {selectedDetails.dayDeadlines.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5 text-[#D9A45B]" />
                  <h3 className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                    Tarihler
                  </h3>
                </div>
                <div className="rounded-xl bg-[#121210]/70 border hairline divide-y divide-white/[0.05]">
                  {selectedDetails.dayDeadlines.map(({ deadline, kind }) => (
                    <div
                      key={`${deadline.id}-${kind}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {kind === 'exact' ? (
                          <button
                            type="button"
                            onClick={() => toggleDeadlineComplete(deadline.id)}
                            className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              deadline.completed
                                ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                                : 'border-white/[0.2] hover:border-[#7BB896]'
                            }`}
                          >
                            {deadline.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                          </button>
                        ) : (
                          <span
                            title="Gelecek tekrarlanan dönem"
                            className="tap-check w-5 h-5 rounded-md border border-dashed border-[#D9A45B]/40 flex items-center justify-center shrink-0 text-[#D9A45B]"
                          >
                            <Repeat className="w-3 h-3" />
                          </span>
                        )}

                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              deadline.completed ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                            }`}
                          >
                            {deadline.title}
                          </p>
                          <p className="text-xs text-[#9C988E]">
                            {deadline.category}
                            {deadline.dueTime ? ` · ${deadline.dueTime}` : ''}
                            {deadline.recurrence !== 'none'
                              ? ` · ${deadline.recurrence === 'monthly' ? 'Aylık' : 'Yıllık'}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      {kind === 'projected' && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#D9A45B]/12 text-[#D9A45B] border border-[#D9A45B]/20 shrink-0">
                          Tekrarlanan
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tasks on selected day */}
            {selectedDetails.dayTasks.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#E5A95C]" />
                  <h3 className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                    Görevler
                  </h3>
                </div>
                <div className="rounded-xl bg-[#121210]/70 border hairline divide-y divide-white/[0.05]">
                  {selectedDetails.dayTasks.map((task) => {
                    const pDot =
                      task.priority === 'high'
                        ? 'bg-[#E07A68]'
                        : task.priority === 'normal'
                        ? 'bg-[#E5A95C]'
                        : 'bg-[#66635B]';
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-3"
                      >
                        <div
                          onClick={() => toggleTaskComplete(task.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer select-none"
                        >
                          <button
                            type="button"
                            className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              task.completed
                                ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                                : 'border-white/[0.2] hover:border-[#E5A95C]'
                            }`}
                          >
                            {task.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                          </button>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${pDot}`} />
                          <span
                            className={`text-sm truncate ${
                              task.completed ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>

                        {!task.completed && (
                          <button
                            type="button"
                            onClick={() => postponeTaskTomorrow(task.id)}
                            title="Yarına ertele"
                            className="inline-flex items-center gap-1 text-xs text-[#66635B] hover:text-[#E5A95C] px-2 py-1 rounded-lg hover:bg-[#1A1A17] transition-colors shrink-0 cursor-pointer"
                          >
                            <span className="hidden sm:inline">Yarına at</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Medications on selected day */}
            {selectedDetails.dayDoses.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pill className="w-3.5 h-3.5 text-[#7BB896]" />
                    <h3 className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                      {selectedIsFuture ? 'Planlanan İlaçlar' : 'İlaçlar'}
                    </h3>
                  </div>
                  {!selectedIsFuture && (
                    <span className="font-mono text-[11px] text-[#9C988E] tabular-nums">
                      {selectedDetails.dayDoses.filter((d) => d.taken).length}/
                      {selectedDetails.dayDoses.length} alındı
                    </span>
                  )}
                </div>
                <div className="rounded-xl bg-[#121210]/70 border hairline divide-y divide-white/[0.05]">
                  {selectedDetails.dayDoses.map(({ med, slot, taken }) => (
                    <div
                      key={`${med.id}-${slot.id}`}
                      onClick={() => {
                        if (!selectedIsFuture) {
                          toggleMedicationSlot(med.id, slot.id, selectedDate);
                        }
                      }}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                        selectedIsFuture
                          ? 'opacity-80'
                          : 'hover:bg-[#22221E]/50 cursor-pointer select-none'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {selectedIsFuture ? (
                          <span className="w-2 h-2 rounded-full bg-[#7BB896]/60 shrink-0 ml-1.5 mr-1.5" />
                        ) : (
                          <button
                            type="button"
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              taken
                                ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                                : 'border-white/[0.2] hover:border-[#7BB896]'
                            }`}
                          >
                            {taken && <Check className="w-3 h-3" strokeWidth={2.5} />}
                          </button>
                        )}
                        <div className="min-w-0">
                          <span
                            className={`text-sm font-medium truncate block ${
                              taken && !selectedIsFuture
                                ? 'line-through text-[#66635B]'
                                : 'text-[#F3F1EC]'
                            }`}
                          >
                            {med.name}
                          </span>
                          <span className="text-xs text-[#9C988E]">
                            {med.dosage} · {slot.label}
                          </span>
                        </div>
                      </div>

                      <span className="font-mono text-xs tabular-nums text-[#9C988E] shrink-0">
                        {slot.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Custom countdown items on selected day */}
            {selectedDetails.dayCustom.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                  Özel Modüller
                </h3>
                <div className="rounded-xl bg-[#121210]/70 border hairline divide-y divide-white/[0.05]">
                  {selectedDetails.dayCustom.map(({ item, moduleName }) => (
                    <div
                      key={item.id}
                      onClick={() => toggleCustomItemComplete(item.id)}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#22221E]/50 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            item.completed
                              ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                              : 'border-white/[0.2]'
                          }`}
                        >
                          {item.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm truncate ${
                              item.completed ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-[#9C988E]">{moduleName}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
