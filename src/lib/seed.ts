import type { AppDataState, ModuleConfig, TelegramSettings } from '../types';
import { addDays, getTodayKey } from './date';

export const DEFAULT_MODULES: ModuleConfig[] = [
  {
    id: 'medications',
    name: 'İlaçlar',
    icon: 'pill',
    color: 'sage',
    enabled: true,
    order: 0,
    isCustom: false,
    description: 'Günlük dozlar, saatler ve kutu stoğu takibi',
  },
  {
    id: 'deadlines',
    name: 'Tarihler',
    icon: 'calendar',
    color: 'ochre',
    enabled: true,
    order: 1,
    isCustom: false,
    description: 'Faturalar, randevular ve tekrarlayan son günler',
  },
  {
    id: 'tasks',
    name: 'Görevler',
    icon: 'check-square',
    color: 'gold',
    enabled: true,
    order: 2,
    isCustom: false,
    description: 'Günlük yapılacaklar ve öncelik sırası',
  },
  {
    id: 'notes',
    name: 'Notlar',
    icon: 'sticky-note',
    color: 'slate',
    enabled: true,
    order: 3,
    isCustom: false,
    description: 'Hızlı notlar ve pratik kontrol listeleri',
  },
];

export const DEFAULT_TELEGRAM_SETTINGS: TelegramSettings = {
  enabled: false,
  botToken: '',
  chatId: '',
  morningSummaryTime: '09:00',
  remindMedications: true,
  remindDeadlines: true,
  timezone: 'Europe/Istanbul',
};

export function createSeedData(): AppDataState {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const nowIso = new Date().toISOString();

  return {
    version: 1,
    modules: DEFAULT_MODULES.map((m) => ({ ...m })),
    medications: [
      {
        id: 'med-d3',
        name: 'D3 Vitamini',
        dosage: '1000 IU · 1 damla',
        slots: [{ id: 'slot-d3-1', label: 'Sabah', time: '09:00' }],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        stockCount: 24,
        lowStockThreshold: 5,
        notes: 'Kahvaltıdan hemen sonra',
        active: true,
        createdAt: nowIso,
      },
      {
        id: 'med-omega',
        name: 'Omega-3',
        dosage: '1 kapsül',
        slots: [{ id: 'slot-omega-1', label: 'Öğle', time: '13:00' }],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        stockCount: 18,
        lowStockThreshold: 5,
        notes: 'Öğle yemeği ile birlikte',
        active: true,
        createdAt: nowIso,
      },
      {
        id: 'med-mag',
        name: 'Magnezyum Bisglisinat',
        dosage: '200 mg · 1 tablet',
        slots: [{ id: 'slot-mag-1', label: 'Akşam', time: '21:30' }],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        stockCount: 4,
        lowStockThreshold: 5,
        notes: 'Uyumadan 1 saat önce',
        active: true,
        createdAt: nowIso,
      },
    ],
    medicationLogs: [
      {
        id: 'log-seed-1',
        medicationId: 'med-d3',
        slotId: 'slot-d3-1',
        date: yesterday,
        takenAt: nowIso,
      },
      {
        id: 'log-seed-2',
        medicationId: 'med-omega',
        slotId: 'slot-omega-1',
        date: yesterday,
        takenAt: nowIso,
      },
      {
        id: 'log-seed-3',
        medicationId: 'med-mag',
        slotId: 'slot-mag-1',
        date: yesterday,
        takenAt: nowIso,
      },
      {
        id: 'log-seed-4',
        medicationId: 'med-d3',
        slotId: 'slot-d3-1',
        date: twoDaysAgo,
        takenAt: nowIso,
      },
      {
        id: 'log-seed-5',
        medicationId: 'med-mag',
        slotId: 'slot-mag-1',
        date: twoDaysAgo,
        takenAt: nowIso,
      },
    ],
    deadlines: [
      {
        id: 'dl-elektrik',
        title: 'Elektrik Faturası Son Ödeme',
        dueDate: addDays(today, 1),
        category: 'Fatura',
        recurrence: 'monthly',
        remindDaysBefore: 3,
        notes: 'Otomatik ödeme kontrol edilecek',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'dl-dis',
        title: 'Diş Hekimi Kontrolü',
        dueDate: addDays(today, 4),
        dueTime: '14:30',
        category: 'Sağlık',
        recurrence: 'none',
        remindDaysBefore: 2,
        notes: '6 aylık rutin kontrol',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'dl-kira',
        title: 'Kira Ödemesi',
        dueDate: addDays(today, 12),
        category: 'Fatura',
        recurrence: 'monthly',
        remindDaysBefore: 3,
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'dl-muayene',
        title: 'Araç Muayenesi',
        dueDate: addDays(today, 28),
        category: 'Resmi',
        recurrence: 'yearly',
        remindDaysBefore: 7,
        notes: 'TÜVTÜRK randevusu alınacak',
        completed: false,
        createdAt: nowIso,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Eczaneden Magnezyum kutusu al',
        priority: 'high',
        dueDate: today,
        category: 'Sağlık',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'task-2',
        title: 'Kan tahlili sonuçlarını PDF olarak indir',
        priority: 'normal',
        dueDate: today,
        category: 'Sağlık',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'task-3',
        title: 'Çalışma masasını toparla',
        priority: 'low',
        dueDate: today,
        category: 'Kişisel',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'task-4',
        title: 'Haftalık market listesini güncelle',
        priority: 'normal',
        dueDate: addDays(today, 2),
        category: 'Ev',
        completed: false,
        createdAt: nowIso,
      },
    ],
    notes: [
      {
        id: 'note-1',
        title: 'Doktora Sorulacaklar',
        content: 'Bir sonraki kontrolde mutlaka netleştirilecekler:',
        checklist: [
          { id: 'chk-1', text: 'D3 vitamini dozajı yeterli mi?', done: false },
          { id: 'chk-2', text: 'Magnezyumu akşam mı almak daha iyi?', done: true },
          { id: 'chk-3', text: 'Kan sayımı tekrar tarihi', done: false },
        ],
        pinned: true,
        updatedAt: nowIso,
      },
      {
        id: 'note-2',
        title: 'Haftalık Rutin Notu',
        content:
          'Pazar akşamları gelecek haftanın faturalarını ve ilaç kutusunu kontrol etmek haftayı çok rahatlatıyor.',
        pinned: false,
        updatedAt: nowIso,
      },
    ],
    customItems: [],
    telegramSettings: { ...DEFAULT_TELEGRAM_SETTINGS },
  };
}

export function createEmptyData(): AppDataState {
  return {
    version: 1,
    modules: DEFAULT_MODULES.map((m) => ({ ...m })),
    medications: [],
    medicationLogs: [],
    deadlines: [],
    tasks: [],
    notes: [],
    customItems: [],
    telegramSettings: { ...DEFAULT_TELEGRAM_SETTINGS },
  };
}
