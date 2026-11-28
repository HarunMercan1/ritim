import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDays, getTodayKey } from '../lib/date';
import type { MedicationSlot, RecurrenceType, SlotLabel, TaskPriority } from '../types';
import { ModuleIcon } from './IconPicker';

const SLOT_LABELS: SlotLabel[] = ['Sabah', 'Öğle', 'Akşam', 'Gece'];
const DEFAULT_SLOT_TIMES: Record<SlotLabel, string> = {
  Sabah: '09:00',
  Öğle: '13:00',
  Akşam: '20:00',
  Gece: '23:00',
};

export const QuickAddModal: React.FC = () => {
  const {
    quickAddOpen,
    quickAddDefaultType,
    quickAddDefaultDate,
    closeQuickAdd,
    enabledModules,
    addMedication,
    addDeadline,
    addTask,
    addNote,
    addCustomItem,
  } = useApp();

  const availableTypes = useMemo(() => {
    return enabledModules.map((m) => ({
      id: m.id,
      name: m.name,
      icon: m.icon,
      isCustom: m.isCustom,
      template: m.template,
    }));
  }, [enabledModules]);

  const [selectedType, setSelectedType] = useState<string>('tasks');
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  // Medication fields
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('1 tablet');
  const [medSlots, setMedSlots] = useState<MedicationSlot[]>([
    { id: 's-1', label: 'Sabah', time: '09:00' },
  ]);
  const [medStock, setMedStock] = useState('');

  // Deadline fields
  const [dlTitle, setDlTitle] = useState('');
  const [dlDate, setDlDate] = useState(addDays(getTodayKey(), 3));
  const [dlCategory, setDlCategory] = useState('Fatura');
  const [dlRecurrence, setDlRecurrence] = useState<RecurrenceType>('none');

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('normal');
  const [taskDate, setTaskDate] = useState(getTodayKey());

  // Note fields
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Custom item fields
  const [customTitle, setCustomTitle] = useState('');
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [customDate, setCustomDate] = useState(addDays(getTodayKey(), 7));

  useEffect(() => {
    if (!quickAddOpen) return;
    if (quickAddDefaultType && availableTypes.some((t) => t.id === quickAddDefaultType)) {
      setSelectedType(quickAddDefaultType);
    } else if (availableTypes.some((t) => t.id === 'tasks')) {
      setSelectedType('tasks');
    } else if (availableTypes[0]) {
      setSelectedType(availableTypes[0].id);
    }

    const today = getTodayKey();
    setDlDate(quickAddDefaultDate ?? addDays(today, 3));
    setTaskDate(quickAddDefaultDate ?? today);
    setCustomDate(quickAddDefaultDate ?? addDays(today, 7));

    const timer = window.setTimeout(() => {
      firstInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [quickAddOpen, quickAddDefaultType, quickAddDefaultDate, availableTypes]);

  if (!quickAddOpen) return null;

  const activeModule = availableTypes.find((t) => t.id === selectedType);

  const resetForms = () => {
    setMedName('');
    setMedDosage('1 tablet');
    setMedSlots([{ id: `s-${Date.now()}`, label: 'Sabah', time: '09:00' }]);
    setMedStock('');
    setDlTitle('');
    setDlDate(addDays(getTodayKey(), 3));
    setDlCategory('Fatura');
    setDlRecurrence('none');
    setTaskTitle('');
    setTaskPriority('normal');
    setTaskDate(getTodayKey());
    setNoteTitle('');
    setNoteContent('');
    setCustomTitle('');
    setCustomSubtitle('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedType === 'medications') {
      if (!medName.trim()) return;
      addMedication({
        name: medName.trim(),
        dosage: medDosage.trim() || '1 doz',
        slots: medSlots,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        stockCount: medStock ? Math.max(0, parseInt(medStock, 10) || 0) : undefined,
        lowStockThreshold: medStock ? 5 : undefined,
        active: true,
      });
    } else if (selectedType === 'deadlines') {
      if (!dlTitle.trim() || !dlDate) return;
      addDeadline({
        title: dlTitle.trim(),
        dueDate: dlDate,
        category: dlCategory,
        recurrence: dlRecurrence,
        remindDaysBefore: 3,
      });
    } else if (selectedType === 'tasks') {
      if (!taskTitle.trim()) return;
      addTask({
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: taskDate || undefined,
      });
    } else if (selectedType === 'notes') {
      if (!noteTitle.trim() && !noteContent.trim()) return;
      addNote({
        title: noteTitle.trim() || 'Hızlı Not',
        content: noteContent.trim(),
        pinned: false,
      });
    } else if (activeModule?.isCustom) {
      if (!customTitle.trim()) return;
      addCustomItem({
        moduleId: activeModule.id,
        title: customTitle.trim(),
        subtitle: customSubtitle.trim() || undefined,
        dueDate: activeModule.template === 'countdown' ? customDate : undefined,
      });
    }

    resetForms();
    closeQuickAdd();
  };

  const addSlotRow = () => {
    const nextLabel = SLOT_LABELS[medSlots.length % SLOT_LABELS.length];
    setMedSlots((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}-${prev.length}`,
        label: nextLabel,
        time: DEFAULT_SLOT_TIMES[nextLabel],
      },
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade"
      onClick={closeQuickAdd}
    >
      <div
        className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.55)] animate-modal max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#F3F1EC]">Hızlı Ekle</h2>
            <span className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#22221E] text-[#66635B] border hairline">
              N
            </span>
          </div>
          <button
            type="button"
            onClick={closeQuickAdd}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#22221E] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type Selector Pills */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {availableTypes.map((t) => {
            const active = selectedType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedType(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#E5A95C]/15 border-[#E5A95C]/45 text-[#E5A95C]'
                    : 'bg-[#121210] border-white/[0.06] text-[#9C988E] hover:text-[#F3F1EC]'
                }`}
              >
                <ModuleIcon name={t.icon} className="w-3.5 h-3.5" />
                {t.name}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {selectedType === 'medications' && (
            <>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">İlaç / Takviye Adı</label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="Örn: D3 Vitamini, B12, Parol..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Dozaj</label>
                  <input
                    type="text"
                    value={medDosage}
                    onChange={(e) => setMedDosage(e.target.value)}
                    placeholder="Örn: 1 tablet"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">
                    Kalan Adet <span className="text-[#66635B]">(opsiyonel)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={medStock}
                    onChange={(e) => setMedStock(e.target.value)}
                    placeholder="Örn: 30"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[#9C988E]">Alım Saatleri</label>
                  <button
                    type="button"
                    onClick={addSlotRow}
                    className="inline-flex items-center gap-1 text-xs text-[#E5A95C] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Saat ekle
                  </button>
                </div>
                <div className="space-y-2">
                  {medSlots.map((slot, idx) => (
                    <div key={slot.id} className="flex items-center gap-2">
                      <select
                        value={slot.label}
                        onChange={(e) => {
                          const label = e.target.value as SlotLabel;
                          setMedSlots((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, label, time: DEFAULT_SLOT_TIMES[label] } : s
                            )
                          );
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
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
                          setMedSlots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, time: e.target.value } : s))
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none"
                      />
                      {medSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMedSlots((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-[#66635B] hover:text-[#E07A68] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {selectedType === 'deadlines' && (
            <>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Başlık</label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={dlTitle}
                  onChange={(e) => setDlTitle(e.target.value)}
                  placeholder="Örn: İnternet faturası, Pasaport randevusu..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Son Tarih</label>
                  <input
                    type="date"
                    required
                    value={dlDate}
                    onChange={(e) => setDlDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Kategori</label>
                  <select
                    value={dlCategory}
                    onChange={(e) => setDlCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
                  >
                    <option value="Fatura">Fatura</option>
                    <option value="Sağlık">Sağlık</option>
                    <option value="Resmi">Resmi</option>
                    <option value="Kişisel">Kişisel</option>
                    <option value="Diğer">Diğer</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Tekrar</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'Tek Sefer' },
                    { id: 'monthly', label: 'Aylık' },
                    { id: 'yearly', label: 'Yıllık' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDlRecurrence(opt.id as RecurrenceType)}
                      className={`py-2 rounded-xl text-xs border transition-colors cursor-pointer ${
                        dlRecurrence === opt.id
                          ? 'bg-[#22221E] border-[#E5A95C]/45 text-[#F3F1EC]'
                          : 'bg-[#121210] border-white/[0.06] text-[#9C988E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {selectedType === 'tasks' && (
            <>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Ne yapılacak?</label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Örn: Kargoyu teslim al..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Tarih</label>
                  <input
                    type="date"
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Öncelik</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
                  >
                    <option value="low">Düşük</option>
                    <option value="normal">Normal</option>
                    <option value="high">Önemli</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {selectedType === 'notes' && (
            <>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Not Başlığı</label>
                <input
                  ref={firstInputRef}
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Kısa başlık..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">İçerik</label>
                <textarea
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Aklındakini buraya bırak..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50 resize-none"
                />
              </div>
            </>
          )}

          {activeModule?.isCustom && (
            <>
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Başlık</label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`${activeModule.name} kaydı...`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">
                    Detay <span className="text-[#66635B]">(opsiyonel)</span>
                  </label>
                  <input
                    type="text"
                    value={customSubtitle}
                    onChange={(e) => setCustomSubtitle(e.target.value)}
                    placeholder="Örn: Günde 2L, 30 dk..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none"
                  />
                </div>
                {activeModule.template === 'countdown' && (
                  <div>
                    <label className="block text-xs text-[#9C988E] mb-1.5">Tarih</label>
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeQuickAdd}
              className="px-4 py-2 rounded-xl text-sm text-[#9C988E] hover:text-[#F3F1EC] transition-colors cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] transition-colors cursor-pointer"
            >
              Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
