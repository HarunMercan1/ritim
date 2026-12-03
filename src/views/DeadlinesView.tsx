import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatCountdownLabel,
  formatFullDate,
  getDaysRemaining,
  getTodayKey,
} from '../lib/date';
import type { Deadline, RecurrenceType } from '../types';

const CATEGORIES = ['Tümü', 'Fatura', 'Sağlık', 'Resmi', 'Kişisel', 'Diğer'];

export const DeadlinesView: React.FC = () => {
  const { data, addDeadline, updateDeadline, deleteDeadline, toggleDeadlineComplete, confirm } = useApp();

  const askDeleteDeadline = async (item: { id: string; title: string }) => {
    const ok = await confirm({ title: 'Tarih silinsin mi?', message: `"${item.title}" silinecek.` });
    if (ok) deleteDeadline(item.id);
    return ok;
  };

  const [selectedCategory, setSelectedCategory] = useState('Tümü');
  const [showCompleted, setShowCompleted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Deadline | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(addDays(getTodayKey(), 3));
  const [dueTime, setDueTime] = useState('');
  const [category, setCategory] = useState('Fatura');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [remindDaysBefore, setRemindDaysBefore] = useState(3);
  const [notes, setNotes] = useState('');

  const todayKey = getTodayKey();

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setDueDate(addDays(todayKey, 3));
    setDueTime('');
    setCategory('Fatura');
    setRecurrence('none');
    setRemindDaysBefore(3);
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: Deadline) => {
    setEditing(item);
    setTitle(item.title);
    setDueDate(item.dueDate);
    setDueTime(item.dueTime ?? '');
    setCategory(item.category);
    setRecurrence(item.recurrence);
    setRemindDaysBefore(item.remindDaysBefore);
    setNotes(item.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;

    const payload = {
      title: title.trim(),
      dueDate,
      dueTime: dueTime.trim() || undefined,
      category,
      recurrence,
      remindDaysBefore,
      notes: notes.trim() || undefined,
    };

    if (editing) {
      updateDeadline(editing.id, payload);
    } else {
      addDeadline(payload);
    }
    setModalOpen(false);
  };

  const { groups, completedItems } = useMemo(() => {
    const filtered = data.deadlines.filter(
      (d) => selectedCategory === 'Tümü' || d.category === selectedCategory
    );

    const active = filtered
      .filter((d) => !d.completed)
      .map((d) => ({ ...d, daysLeft: getDaysRemaining(d.dueDate, todayKey) }))
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const done = filtered.filter((d) => d.completed);

    return {
      groups: [
        {
          id: 'urgent',
          label: 'Acil & Bugün',
          items: active.filter((d) => d.daysLeft <= 0),
        },
        {
          id: 'week',
          label: 'Bu Hafta',
          items: active.filter((d) => d.daysLeft >= 1 && d.daysLeft <= 7),
        },
        {
          id: 'month',
          label: 'Bu Ay',
          items: active.filter((d) => d.daysLeft >= 8 && d.daysLeft <= 30),
        },
        {
          id: 'later',
          label: 'İleride',
          items: active.filter((d) => d.daysLeft > 30),
        },
      ].filter((g) => g.items.length > 0),
      completedItems: done,
    };
  }, [data.deadlines, selectedCategory, todayKey]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">
            Yaklaşan Tarihler
          </h1>
          <p className="text-sm text-[#9C988E] mt-1">
            Faturalar, randevular ve unutulmaması gereken tüm son günler.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.25} />
          Tarih Ekle
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#22221E] border-[#E5A95C]/40 text-[#F3F1EC]'
                  : 'bg-[#1A1A17] border-white/[0.06] text-[#9C988E] hover:text-[#F3F1EC]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Groups */}
      {groups.length === 0 ? (
        <div className="rounded-2xl bg-[#1A1A17] border hairline p-8 text-center space-y-2">
          <CalendarClock className="w-7 h-7 text-[#66635B] mx-auto" strokeWidth={1.5} />
          <p className="text-sm text-[#9C988E]">Bu kategoride yaklaşan bir tarih yok.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.id} className="space-y-2.5">
              <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
                {group.label}
              </h2>
              <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
                {group.items.map((item) => {
                  const isUrgent = item.daysLeft <= 0;
                  const isSoon = item.daysLeft > 0 && item.daysLeft <= 3;

                  const badgeClass = isUrgent
                    ? 'bg-[#E07A68]/14 text-[#E07A68] border-[#E07A68]/25'
                    : isSoon
                    ? 'bg-[#D9A45B]/14 text-[#D9A45B] border-[#D9A45B]/25'
                    : 'bg-[#121210] text-[#9C988E] border-white/[0.07]';

                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3.5 hover:bg-[#22221E]/60 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => toggleDeadlineComplete(item.id)}
                            title={
                              item.recurrence !== 'none'
                                ? 'Tamamla ve sonraki döneme taşı'
                                : 'Tamamlandı işaretle'
                            }
                            className="tap-check mt-0.5 w-5 h-5 rounded-md border border-white/[0.2] hover:border-[#7BB896] hover:bg-[#7BB896]/15 flex items-center justify-center shrink-0 transition-colors cursor-pointer text-transparent hover:text-[#7BB896]"
                          >
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="text-left min-w-0 flex-1 cursor-pointer group"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[15px] font-medium text-[#F3F1EC] group-hover:text-[#E5A95C] transition-colors">
                                {item.title}
                              </span>
                              {item.recurrence !== 'none' && (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-[#121210] border hairline text-[#9C988E]">
                                  <Repeat className="w-3 h-3 text-[#E5A95C]" />
                                  {item.recurrence === 'monthly' ? 'Aylık' : 'Yıllık'}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <span
                          className={`font-mono text-[11px] font-medium tabular-nums px-2.5 py-1 rounded-lg border shrink-0 ${badgeClass}`}
                        >
                          {formatCountdownLabel(item.daysLeft)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-8.5">
                        <p className="text-xs text-[#9C988E] min-w-0 truncate">
                          {formatFullDate(item.dueDate)}
                          {item.dueTime ? ` · ${item.dueTime}` : ''} · {item.category}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Düzenle"
                            aria-label="Tarihi düzenle"
                            className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#121210] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void askDeleteDeadline(item)}
                            title="Sil"
                            aria-label="Tarihi sil"
                            className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Completed Collapsible */}
      {completedItems.length > 0 && (
        <section className="space-y-2.5">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#66635B] hover:text-[#9C988E] cursor-pointer"
          >
            {showCompleted ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            Tamamlananlar ({completedItems.length})
          </button>

          {showCompleted && (
            <div className="rounded-2xl bg-[#1A1A17]/60 border hairline divide-y divide-white/[0.04]">
              {completedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeadlineComplete(item.id)}
                    className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-md bg-[#7BB896]/20 text-[#7BB896] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                    <span className="line-through text-[#66635B] truncate">{item.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void askDeleteDeadline(item)}
                    className="tap-icon p-1.5 text-[#66635B] hover:text-[#E07A68] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-6 animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-[#F3F1EC]">
                {editing ? 'Tarihi Düzenle' : 'Yeni Tarih Ekle'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Başlık</label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: Elektrik Faturası"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Tarih</label>
                  <input
                    required
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">
                    Saat <span className="text-[#66635B]">(opsiyonel)</span>
                  </label>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                  >
                    {CATEGORIES.filter((c) => c !== 'Tümü').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Kaç gün önce uyar?</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={remindDaysBefore}
                    onChange={(e) => setRemindDaysBefore(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Tekrarlama</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'Tek Sefer' },
                    { id: 'monthly', label: 'Aylık' },
                    { id: 'yearly', label: 'Yıllık' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRecurrence(r.id as RecurrenceType)}
                      className={`py-2 rounded-xl text-xs border transition-colors cursor-pointer ${
                        recurrence === r.id
                          ? 'bg-[#22221E] border-[#E5A95C]/45 text-[#F3F1EC]'
                          : 'bg-[#121210] border-white/[0.06] text-[#9C988E]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Not (opsiyonel)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Kısa hatırlatma notu..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {editing ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (await askDeleteDeadline(editing)) setModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Sil
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
