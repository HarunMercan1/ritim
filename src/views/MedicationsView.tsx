import React, { useMemo, useState } from 'react';
import { Check, Edit3, PackagePlus, Pill, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getDayOfWeekIndex,
  getLast7DayKeys,
  getTodayKey,
  TURKISH_DAYS_SHORT,
} from '../lib/date';
import type { Medication, MedicationSlot, SlotLabel } from '../types';

const SLOT_LABELS: SlotLabel[] = ['Sabah', 'Öğle', 'Akşam', 'Gece'];
const DEFAULT_TIMES: Record<SlotLabel, string> = {
  Sabah: '09:00',
  Öğle: '13:00',
  Akşam: '20:00',
  Gece: '23:00',
};

export const MedicationsView: React.FC = () => {
  const {
    data,
    addMedication,
    updateMedication,
    deleteMedication,
    toggleMedicationSlot,
    adjustMedicationStock,
    isSlotTaken,
    confirm,
  } = useApp();

  const askDeleteMedication = async (item: { id: string; name: string }) => {
    const ok = await confirm({ title: 'İlaç silinsin mi?', message: `"${item.name}" silinecek. Alım geçmişi de silinir.` });
    if (ok) deleteMedication(item.id);
    return ok;
  };


  const todayKey = getTodayKey();
  const todayDayIdx = getDayOfWeekIndex(todayKey);
  const last7Days = useMemo(() => getLast7DayKeys(), []);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('1 tablet');
  const [slots, setSlots] = useState<MedicationSlot[]>([
    { id: 'slot-1', label: 'Sabah', time: '09:00' },
  ]);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [stockCount, setStockCount] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  const openCreateModal = () => {
    setEditingMed(null);
    setName('');
    setDosage('1 tablet');
    setSlots([{ id: `s-${Date.now()}`, label: 'Sabah', time: '09:00' }]);
    setDaysOfWeek([0, 1, 2, 3, 4, 5, 6]);
    setStockCount('30');
    setLowStockThreshold('5');
    setNotes('');
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (med: Medication) => {
    setEditingMed(med);
    setName(med.name);
    setDosage(med.dosage);
    setSlots(med.slots.length > 0 ? med.slots : [{ id: 's-1', label: 'Sabah', time: '09:00' }]);
    setDaysOfWeek(med.daysOfWeek);
    setStockCount(typeof med.stockCount === 'number' ? String(med.stockCount) : '');
    setLowStockThreshold(
      typeof med.lowStockThreshold === 'number' ? String(med.lowStockThreshold) : '5'
    );
    setNotes(med.notes ?? '');
    setActive(med.active);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name: name.trim(),
      dosage: dosage.trim() || '1 doz',
      slots: [...slots].sort((a, b) => a.time.localeCompare(b.time)),
      daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
      stockCount: stockCount !== '' ? Math.max(0, parseInt(stockCount, 10) || 0) : undefined,
      lowStockThreshold:
        stockCount !== '' ? Math.max(1, parseInt(lowStockThreshold, 10) || 5) : undefined,
      notes: notes.trim() || undefined,
      active,
    };

    if (editingMed) {
      updateMedication(editingMed.id, payload);
    } else {
      addMedication(payload);
    }
    setModalOpen(false);
  };

  const toggleDay = (idx: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()
    );
  };

  const todayDoses = useMemo(() => {
    const list: {
      med: Medication;
      slot: MedicationSlot;
      taken: boolean;
    }[] = [];

    for (const med of data.medications) {
      if (!med.active || !med.daysOfWeek.includes(todayDayIdx)) continue;
      for (const slot of med.slots) {
        list.push({
          med,
          slot,
          taken: isSlotTaken(med.id, slot.id, todayKey),
        });
      }
    }
    return list.sort((a, b) => a.slot.time.localeCompare(b.slot.time));
  }, [data.medications, isSlotTaken, todayDayIdx, todayKey]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">İlaçlar & Rutin</h1>
          <p className="text-sm text-[#9C988E] mt-1">
            Günlük dozlarını işaretle, kutu stoğunu takip et.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.25} />
          İlaç Ekle
        </button>
      </div>

      {/* Today's Schedule */}
      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
          Bugünün Takvimi
        </h2>

        {todayDoses.length === 0 ? (
          <div className="rounded-2xl bg-[#1A1A17] border hairline p-6 text-sm text-[#66635B]">
            Bugün için aktif ilaç dozu bulunmuyor.
          </div>
        ) : (
          <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
            {todayDoses.map(({ med, slot, taken }) => (
              <div
                key={`${med.id}-${slot.id}`}
                onClick={() => toggleMedicationSlot(med.id, slot.id, todayKey)}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/70 transition-colors cursor-pointer select-none"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    className={`tap-check w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      taken
                        ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                        : 'border-white/[0.2] hover:border-[#7BB896]'
                    }`}
                  >
                    {taken && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-[15px] font-medium truncate ${
                        taken ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                      }`}
                    >
                      {med.name}
                    </p>
                    <p className="text-xs text-[#9C988E] truncate">
                      {med.dosage} · {slot.label}
                      {med.notes ? ` · ${med.notes}` : ''}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums px-2.5 py-1 rounded-lg bg-[#121210] border hairline text-[#9C988E] shrink-0">
                  {slot.time}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Medications */}
      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-[0.08em] font-semibold text-[#9C988E]">
          Tüm İlaçlarım ({data.medications.length})
        </h2>

        {data.medications.length === 0 ? (
          <div className="rounded-2xl bg-[#1A1A17] border hairline p-8 text-center space-y-2">
            <Pill className="w-7 h-7 text-[#66635B] mx-auto" strokeWidth={1.5} />
            <p className="text-sm text-[#9C988E]">Henüz eklenmiş ilaç veya takviye yok.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.medications.map((med) => {
              const lowStock =
                typeof med.stockCount === 'number' &&
                typeof med.lowStockThreshold === 'number' &&
                med.stockCount <= med.lowStockThreshold;

              return (
                <div
                  key={med.id}
                  className="rounded-2xl bg-[#1A1A17] border hairline p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-semibold text-[#F3F1EC]">{med.name}</h3>
                        <span className="text-xs text-[#9C988E] bg-[#121210] px-2 py-0.5 rounded-md border hairline">
                          {med.dosage}
                        </span>
                        {!med.active && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.05] text-[#66635B]">
                            Duraklatıldı
                          </span>
                        )}
                      </div>
                      {med.notes && <p className="text-xs text-[#9C988E]">{med.notes}</p>}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(med)}
                        title="Düzenle"
                        className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#22221E] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void askDeleteMedication(med)}
                        title="Sil"
                        className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Slots & 7-Day Adherence */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {med.slots.map((s) => (
                        <span
                          key={s.id}
                          className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-[#121210] border hairline text-[#9C988E]"
                        >
                          <span>{s.label}</span>
                          <span className="font-mono text-[#F3F1EC]">{s.time}</span>
                        </span>
                      ))}
                    </div>

                    {/* 7-day micro-dots */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#66635B]">Son 7 gün</span>
                      <div className="flex items-center gap-1">
                        {last7Days.map((dayKey) => {
                          const totalSlots = med.slots.length;
                          const takenCount = med.slots.filter((s) =>
                            isSlotTaken(med.id, s.id, dayKey)
                          ).length;
                          const full = totalSlots > 0 && takenCount >= totalSlots;
                          const partial = takenCount > 0 && takenCount < totalSlots;

                          return (
                            <span
                              key={dayKey}
                              title={`${dayKey}: ${takenCount}/${totalSlots}`}
                              className={`w-2.5 h-2.5 rounded-xs ${
                                full
                                  ? 'bg-[#7BB896]'
                                  : partial
                                  ? 'bg-[#E5A95C]'
                                  : 'bg-white/[0.08]'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Stock Footer */}
                  {typeof med.stockCount === 'number' && (
                    <div className="flex items-center justify-between gap-3 pt-3 border-t hairline">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#9C988E]">Kalan stok:</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            lowStock ? 'text-[#E07A68]' : 'text-[#F3F1EC]'
                          }`}
                        >
                          {med.stockCount} adet
                        </span>
                        {lowStock && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#E07A68]/12 text-[#E07A68] border border-[#E07A68]/20">
                            Azaldı
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustMedicationStock(med.id, 10)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-[#22221E] border hairline text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5 text-[#7BB896]" />
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustMedicationStock(med.id, 30)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-[#22221E] border hairline text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                        >
                          +30
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-6 animate-modal max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-[#F3F1EC]">
                {editingMed ? 'İlacı Düzenle' : 'Yeni İlaç Ekle'}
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
                <label className="block text-xs text-[#9C988E] mb-1.5">İlaç Adı</label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: D3 Vitamini"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Dozaj</label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="Örn: 1 tablet"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Not (opsiyonel)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Örn: Tok karnına"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
                  />
                </div>
              </div>

              {/* Slots */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[#9C988E]">Alım Saatleri</label>
                  <button
                    type="button"
                    onClick={() => {
                      const lbl = SLOT_LABELS[slots.length % SLOT_LABELS.length];
                      setSlots((prev) => [
                        ...prev,
                        { id: `s-${Date.now()}`, label: lbl, time: DEFAULT_TIMES[lbl] },
                      ]);
                    }}
                    className="text-xs text-[#E5A95C] hover:underline cursor-pointer"
                  >
                    + Saat ekle
                  </button>
                </div>
                <div className="space-y-2">
                  {slots.map((slot, idx) => (
                    <div key={slot.id} className="flex items-center gap-2">
                      <select
                        value={slot.label}
                        onChange={(e) => {
                          const lbl = e.target.value as SlotLabel;
                          setSlots((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, label: lbl, time: DEFAULT_TIMES[lbl] } : s
                            )
                          );
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                      >
                        {SLOT_LABELS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={slot.time}
                        onChange={(e) =>
                          setSlots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, time: e.target.value } : s))
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                      />
                      {slots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2 text-[#66635B] hover:text-[#E07A68] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Days of Week */}
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Günler</label>
                <div className="grid grid-cols-7 gap-1.5">
                  {TURKISH_DAYS_SHORT.map((dayLabel, idx) => {
                    const active = daysOfWeek.includes(idx);
                    return (
                      <button
                        key={dayLabel}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7BB896]/15 border-[#7BB896]/45 text-[#7BB896]'
                            : 'bg-[#121210] border-white/[0.06] text-[#66635B]'
                        }`}
                      >
                        {dayLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stock */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">
                    Kutu Adedi <span className="text-[#66635B]">(opsiyonel)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stockCount}
                    onChange={(e) => setStockCount(e.target.value)}
                    placeholder="Örn: 30"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Azalma Uyarı Sınırı</label>
                  <input
                    type="number"
                    min={1}
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
              </div>

              {editingMed && (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline">
                  <div>
                    <span className="text-xs font-medium text-[#F3F1EC] block">
                      İlaç Takibi Aktif
                    </span>
                    <span className="text-[11px] text-[#66635B]">
                      Duraklatırsan günlük listende ve hatırlatmalarda gizlenir
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => setActive((v) => !v)}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      active ? 'bg-[#7BB896]' : 'bg-white/[0.12]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#121210] transition-transform ${
                        active ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                {editingMed ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (await askDeleteMedication(editingMed)) setModalOpen(false);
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
