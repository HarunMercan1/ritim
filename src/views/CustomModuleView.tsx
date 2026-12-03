import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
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
import type { CustomItem, ModuleConfig } from '../types';
import { ModuleIcon } from '../components/IconPicker';

export const CustomModuleView: React.FC<{ module: ModuleConfig }> = ({ module }) => {
  const {
    data,
    addCustomItem,
    updateCustomItem,
    deleteCustomItem,
    toggleCustomItemHabitToday,
    toggleCustomItemComplete,
    confirm,
  } = useApp();

  const askDeleteItem = async (item: { id: string; title: string }) => {
    const ok = await confirm({ title: 'Kayıt silinsin mi?', message: `"${item.title}" silinecek.` });
    if (ok) deleteCustomItem(item.id);
    return ok;
  };


  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [dueDate, setDueDate] = useState(addDays(getTodayKey(), 7));

  const [editingItem, setEditingItem] = useState<CustomItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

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

  const openEditModal = (item: CustomItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditSubtitle(item.subtitle ?? '');
    setEditDueDate(item.dueDate ?? addDays(todayKey, 7));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitle.trim()) return;
    updateCustomItem(editingItem.id, {
      title: editTitle.trim(),
      subtitle: editSubtitle.trim() || undefined,
      dueDate: module.template === 'countdown' ? editDueDate : undefined,
    });
    setEditingItem(null);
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
                    className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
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

                <div className="flex items-center gap-1.5 shrink-0">
                  {isHabit && (
                    <div className="hidden sm:flex items-center gap-1 mr-1.5">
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
                    onClick={() => openEditModal(item)}
                    title="Düzenle"
                    aria-label="Kaydı düzenle"
                    className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#121210] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void askDeleteItem(item)}
                    title="Sil"
                    aria-label="Kaydı sil"
                    className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#E07A68] hover:bg-[#E07A68]/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Custom Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-6 animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-[#F3F1EC]">Kaydı Düzenle</h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Başlık</label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Alt Bilgi (opsiyonel)</label>
                <input
                  type="text"
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                />
              </div>

              {module.template === 'countdown' && (
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Tarih</label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (await askDeleteItem(editingItem)) setEditingItem(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Sil
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 rounded-xl text-sm text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] cursor-pointer"
                  >
                    Kaydet
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
