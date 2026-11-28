import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatCountdownLabel,
  formatFullDate,
  getDaysRemaining,
  getLast7DayKeys,
  getTodayKey,
} from '../lib/date';
import { getAccent } from '../lib/styles';
import type { ModuleConfig } from '../types';
import { ModuleIcon } from '../components/IconPicker';

export const CustomModuleView: React.FC<{ module: ModuleConfig }> = ({ module }) => {
  const {
    data,
    addCustomItem,
    deleteCustomItem,
    toggleCustomItemHabitToday,
    toggleCustomItemComplete,
  } = useApp();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [dueDate, setDueDate] = useState(addDays(getTodayKey(), 7));

  const todayKey = getTodayKey();
  const last7Days = useMemo(() => getLast7DayKeys(), []);
  const accent = getAccent(module.color);

  const items = useMemo(
    () => data.customItems.filter((i) => i.moduleId === module.id),
    [data.customItems, module.id]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCustomItem({
      moduleId: module.id,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      dueDate: module.template === 'countdown' ? dueDate : undefined,
    });
    setTitle('');
    setSubtitle('');
  };

  const templateLabel =
    module.template === 'habit'
      ? 'Günlük Alışkanlık Takibi'
      : module.template === 'countdown'
      ? 'Tarih & Geri Sayım'
      : 'Kontrol Listesi';

  return (
    <div className="space-y-8">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl ${accent.bgClass} ${accent.textClass} border ${accent.borderClass} flex items-center justify-center shrink-0 mt-0.5`}
        >
          <ModuleIcon name={module.icon} className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">{module.name}</h1>
          <p className="text-sm text-[#9C988E] mt-0.5">
            {module.description || templateLabel}
          </p>
        </div>
      </div>

      {/* Inline Add */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl bg-[#1A1A17] border hairline p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`${module.name} için yeni kayıt...`}
            className="flex-1 bg-transparent px-2 py-1 text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#E5A95C] text-[#121210] text-xs font-semibold hover:bg-[#ebb66f] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            Ekle
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t hairline">
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Alt bilgi / detay (opsiyonel)"
            className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg bg-[#121210] border hairline text-xs text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none"
          />
          {module.template === 'countdown' && (
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#121210] border hairline text-xs font-mono text-[#9C988E]"
            />
          )}
        </div>
      </form>

      {/* Items List */}
      {items.length === 0 ? (
        <div className="rounded-2xl bg-[#1A1A17] border hairline p-8 text-center space-y-2">
          <span className={`${accent.textClass} inline-block`}>
            <ModuleIcon name={module.icon} className="w-7 h-7" />
          </span>
          <p className="text-sm text-[#9C988E]">Bu modülde henüz kayıt yok. Yukarıdan ekleyebilirsin.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
          {items.map((item) => {
            const isHabit = module.template === 'habit';
            const isCountdown = module.template === 'countdown';
            const done = isHabit
              ? (item.completedDates ?? []).includes(todayKey)
              : item.completed;

            const daysLeft =
              isCountdown && item.dueDate
                ? getDaysRemaining(item.dueDate, todayKey)
                : null;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/60 transition-colors"
              >
                <div
                  onClick={() =>
                    isHabit
                      ? toggleCustomItemHabitToday(item.id, todayKey)
                      : toggleCustomItemComplete(item.id)
                  }
                  className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer select-none"
                >
                  <button
                    type="button"
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      done
                        ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                        : 'border-white/[0.2] hover:border-[#E5A95C]'
                    }`}
                  >
                    {done && <Check className="w-3 h-3" strokeWidth={2.5} />}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-[15px] font-medium truncate ${
                        done && !isHabit ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {(item.subtitle || (isCountdown && item.dueDate)) && (
                      <p className="text-xs text-[#9C988E] truncate">
                        {item.subtitle}
                        {item.subtitle && item.dueDate ? ' · ' : ''}
                        {isCountdown && item.dueDate ? formatFullDate(item.dueDate) : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isHabit && (
                    <div className="hidden sm:flex items-center gap-1">
                      {last7Days.map((day) => {
                        const checked = (item.completedDates ?? []).includes(day);
                        return (
                          <span
                            key={day}
                            title={day}
                            className={`w-2.5 h-2.5 rounded-xs ${
                              checked ? 'bg-[#7BB896]' : 'bg-white/[0.08]'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}

                  {daysLeft !== null && (
                    <span
                      className={`font-mono text-[11px] font-medium tabular-nums px-2.5 py-1 rounded-lg border ${
                        daysLeft <= 0
                          ? 'bg-[#E07A68]/14 text-[#E07A68] border-[#E07A68]/25'
                          : daysLeft <= 3
                          ? 'bg-[#D9A45B]/14 text-[#D9A45B] border-[#D9A45B]/25'
                          : 'bg-[#121210] text-[#9C988E] border-white/[0.07]'
                      }`}
                    >
                      {formatCountdownLabel(daysLeft)}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteCustomItem(item.id)}
                    className="p-1.5 rounded-lg text-[#66635B] hover:text-[#E07A68] hover:bg-[#121210] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
