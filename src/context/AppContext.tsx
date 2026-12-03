import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ActiveView,
  AppDataState,
  CustomItem,
  CustomTemplateType,
  Deadline,
  Medication,
  ModuleAccentColor,
  ModuleConfig,
  NoteItem,
  TaskItem,
  TelegramSettings,
  ToastItem,
} from '../types';
import { addDays, advanceRecurrenceDate, getDayOfWeekIndex, getTodayKey } from '../lib/date';
import { createEmptyData, createSeedData, DEFAULT_MODULES, DEFAULT_TELEGRAM_SETTINGS } from '../lib/seed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  EMPTY_SNAPSHOT,
  fetchCloudState,
  pushCloudState,
  type SyncedIdSnapshot,
} from '../lib/supabaseSync';
import {
  buildDailyReportMessage,
  notifyDeadlineCompleted,
  notifyMedicationTaken,
  notifyTaskCompleted,
  sendTelegramMessage,
} from '../lib/telegram';

const STORAGE_KEY = 'ritim_state_v1';

function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || typeof parsed !== 'object') return createSeedData();

    return {
      version: 1,
      modules: Array.isArray(parsed.modules) && parsed.modules.length > 0
        ? parsed.modules
        : DEFAULT_MODULES.map((m) => ({ ...m })),
      medications: Array.isArray(parsed.medications) ? parsed.medications : [],
      medicationLogs: Array.isArray(parsed.medicationLogs) ? parsed.medicationLogs : [],
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
      telegramSettings: {
        ...DEFAULT_TELEGRAM_SETTINGS,
        ...(parsed.telegramSettings ?? {}),
      },
    };
  } catch {
    return createSeedData();
  }
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning';
}

// Telefonlarda kısa titreşim geri bildirimi (destekleniyorsa).
export function haptic(ms = 12) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {
    /* yok say */
  }
}

interface AppContextValue {
  data: AppDataState;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  quickAddOpen: boolean;
  quickAddDefaultType: string | null;
  quickAddDefaultDate: string | null;
  openQuickAdd: (defaultType?: string, defaultDate?: string) => void;
  closeQuickAdd: () => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  confirmRequest: ConfirmOptions | null;
  resolveConfirm: (confirmed: boolean) => void;

  // Auth / Supabase
  user: User | null;
  authLoading: boolean;
  signOut: () => Promise<void>;
  syncStatus: 'local' | 'loading' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;

  // Ordered modules
  orderedModules: ModuleConfig[];
  enabledModules: ModuleConfig[];

  // Medications
  addMedication: (med: Omit<Medication, 'id' | 'createdAt'>) => void;
  updateMedication: (id: string, patch: Partial<Medication>) => void;
  deleteMedication: (id: string) => void;
  toggleMedicationSlot: (medicationId: string, slotId: string, date?: string) => void;
  adjustMedicationStock: (id: string, delta: number) => void;
  isSlotTaken: (medicationId: string, slotId: string, date?: string) => boolean;

  // Deadlines
  addDeadline: (deadline: Omit<Deadline, 'id' | 'createdAt' | 'completed'>) => void;
  updateDeadline: (id: string, patch: Partial<Deadline>) => void;
  deleteDeadline: (id: string) => void;
  toggleDeadlineComplete: (id: string) => void;

  // Tasks
  addTask: (task: Omit<TaskItem, 'id' | 'createdAt' | 'completed'>) => void;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  deleteTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;
  postponeTaskTomorrow: (id: string) => void;

  // Notes
  addNote: (note: Omit<NoteItem, 'id' | 'updatedAt'>) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  toggleNotePin: (id: string) => void;
  toggleNoteChecklistItem: (noteId: string, itemId: string) => void;

  // Custom module items
  addCustomItem: (item: Omit<CustomItem, 'id' | 'createdAt' | 'completed'>) => void;
  updateCustomItem: (id: string, patch: Partial<CustomItem>) => void;
  deleteCustomItem: (id: string) => void;
  toggleCustomItemHabitToday: (id: string, date?: string) => void;
  toggleCustomItemComplete: (id: string) => void;

  // Modules config
  toggleModuleEnabled: (id: string) => void;
  reorderModule: (id: string, direction: 'up' | 'down') => void;
  updateModule: (id: string, patch: Partial<ModuleConfig>) => void;
  addCustomModule: (input: {
    name: string;
    template: CustomTemplateType;
    icon: string;
    color: ModuleAccentColor;
    description?: string;
  }) => ModuleConfig;
  deleteCustomModule: (id: string) => void;

  // Telegram & Data
  updateTelegramSettings: (patch: Partial<TelegramSettings>) => void;
  sendDailyReportNow: () => Promise<{ ok: boolean; error?: string }>;
  exportDataJson: () => string;
  importDataJson: (jsonText: string) => { ok: boolean; error?: string };
  resetToSeed: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppDataState>(loadInitialState);
  const [activeView, setActiveView] = useState<ActiveView>('today');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDefaultType, setQuickAddDefaultType] = useState<string | null>(null);
  const [quickAddDefaultDate, setQuickAddDefaultDate] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<
    'local' | 'loading' | 'syncing' | 'synced' | 'error'
  >(isSupabaseConfigured ? 'loading' : 'local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const hasHydratedCloudRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const lastSyncedSnapshotRef = useRef<SyncedIdSnapshot>(EMPTY_SNAPSHOT);
  const syncTimerRef = useRef<number | null>(null);
  const latestDataRef = useRef<AppDataState>(data);
  latestDataRef.current = data;

  // Persist locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  // Optional Supabase auth listener
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      setUser(sessionData.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    hasHydratedCloudRef.current = false;
    lastSyncedSnapshotRef.current = EMPTY_SNAPSHOT;
    setSyncStatus(isSupabaseConfigured ? 'loading' : 'local');
    setSyncError(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
  }, []);

  // Initial Supabase hydration when user signs in
  useEffect(() => {
    if (!isSupabaseConfigured || !user) {
      hasHydratedCloudRef.current = false;
      lastSyncedSnapshotRef.current = EMPTY_SNAPSHOT;
      setSyncStatus(isSupabaseConfigured ? 'loading' : 'local');
      return;
    }

    let cancelled = false;
    setSyncStatus('loading');
    setSyncError(null);

    (async () => {
      try {
        const res = await fetchCloudState(user.id);
        if (cancelled) return;

        if (res.isEmpty) {
          const snapshot = await pushCloudState(user.id, latestDataRef.current, EMPTY_SNAPSHOT);
          if (cancelled) return;
          lastSyncedSnapshotRef.current = snapshot;
          hasHydratedCloudRef.current = true;
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
        } else if (res.state) {
          skipNextPushRef.current = true;
          lastSyncedSnapshotRef.current = res.snapshot;
          hasHydratedCloudRef.current = true;
          setData(res.state);
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
        }
      } catch (err) {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Bulut senkronizasyonu başarısız.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Debounced auto-push to Supabase on local state changes
  useEffect(() => {
    if (!isSupabaseConfigured || !user || !hasHydratedCloudRef.current) return;

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    setSyncStatus('syncing');
    syncTimerRef.current = window.setTimeout(async () => {
      syncTimerRef.current = null;
      try {
        const snapshot = await pushCloudState(user.id, data, lastSyncedSnapshotRef.current);
        lastSyncedSnapshotRef.current = snapshot;
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Değişiklikler buluta yazılamadı.');
      }
    }, 700);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [data, user]);

  const syncNow = useCallback(async () => {
    if (!isSupabaseConfigured || !user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      if (!hasHydratedCloudRef.current || syncStatus === 'error') {
        const snapshot = await pushCloudState(user.id, latestDataRef.current, lastSyncedSnapshotRef.current);
        lastSyncedSnapshotRef.current = snapshot;
        hasHydratedCloudRef.current = true;
      } else {
        const res = await fetchCloudState(user.id);
        if (res.state) {
          skipNextPushRef.current = true;
          lastSyncedSnapshotRef.current = res.snapshot;
          setData(res.state);
        }
      }
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Senkronizasyon hatası.');
    }
  }, [syncStatus, user]);

  // Refresh from cloud when switching back to this tab/app (PC <-> phone sync)
  useEffect(() => {
    if (!isSupabaseConfigured || !user) return;
    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        hasHydratedCloudRef.current &&
        syncTimerRef.current === null
      ) {
        void syncNow();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [syncNow, user]);

  const [confirmRequest, setConfirmRequest] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    // Açık bir onay varsa onu iptal sayıp yenisini göster.
    confirmResolverRef.current?.(false);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmRequest(options);
    });
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    const resolve = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmRequest(null);
    if (confirmed) haptic(20);
    resolve?.(confirmed);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, toast.onUndo ? 7000 : 4500);
    },
    []
  );

  const openQuickAdd = useCallback((defaultType?: string, defaultDate?: string) => {
    setQuickAddDefaultType(defaultType ?? null);
    setQuickAddDefaultDate(defaultDate ?? null);
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
    setQuickAddDefaultDate(null);
  }, []);

  // Global keyboard shortcuts: N or Ctrl/Cmd+K -> Quick Add, Escape -> Close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickAddOpen(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        requestAnimationFrame(() => openQuickAdd());
        return;
      }

      if (!isEditing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        e.stopPropagation();
        requestAnimationFrame(() => openQuickAdd());
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [openQuickAdd]);

  const orderedModules = useMemo(
    () => [...data.modules].sort((a, b) => a.order - b.order),
    [data.modules]
  );

  const enabledModules = useMemo(
    () => orderedModules.filter((m) => m.enabled),
    [orderedModules]
  );

  // If active module gets disabled or deleted, return to today
  useEffect(() => {
    if (activeView === 'today' || activeView === 'calendar' || activeView === 'settings') return;
    const exists = data.modules.some((m) => m.id === activeView && m.enabled);
    if (!exists) {
      setActiveView('today');
    }
  }, [activeView, data.modules]);

  // Medications
  const addMedication = useCallback(
    (med: Omit<Medication, 'id' | 'createdAt'>) => {
      const newMed: Medication = {
        ...med,
        id: uid('med'),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        medications: [newMed, ...prev.medications],
      }));
      showToast({ message: `${med.name} eklendi`, tone: 'success' });
    },
    [showToast]
  );

  const updateMedication = useCallback((id: string, patch: Partial<Medication>) => {
    setData((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const deleteMedication = useCallback(
    (id: string) => {
      const removed = latestDataRef.current.medications.find((m) => m.id === id);
      const removedLogs = latestDataRef.current.medicationLogs.filter((l) => l.medicationId === id);
      setData((prev) => ({
        ...prev,
        medications: prev.medications.filter((m) => m.id !== id),
        medicationLogs: prev.medicationLogs.filter((l) => l.medicationId !== id),
      }));
      showToast({
        message: 'İlaç silindi',
        undoLabel: 'Geri Al',
        onUndo: removed
          ? () =>
              setData((prev) => ({
                ...prev,
                medications: [...prev.medications, removed],
                medicationLogs: [...prev.medicationLogs, ...removedLogs],
              }))
          : undefined,
      });
    },
    [showToast]
  );

  const isSlotTaken = useCallback(
    (medicationId: string, slotId: string, date: string = getTodayKey()) => {
      return data.medicationLogs.some(
        (l) => l.medicationId === medicationId && l.slotId === slotId && l.date === date
      );
    },
    [data.medicationLogs]
  );

  const toggleMedicationSlot = useCallback(
    (medicationId: string, slotId: string, date: string = getTodayKey()) => {
      haptic();
      const med = data.medications.find((m) => m.id === medicationId);
      const existing = data.medicationLogs.find(
        (l) => l.medicationId === medicationId && l.slotId === slotId && l.date === date
      );

      if (existing) {
        setData((prev) => ({
          ...prev,
          medicationLogs: prev.medicationLogs.filter((l) => l.id !== existing.id),
          medications: prev.medications.map((m) =>
            m.id === medicationId && typeof m.stockCount === 'number'
              ? { ...m, stockCount: m.stockCount + 1 }
              : m
          ),
        }));
        showToast({ message: `${med?.name ?? 'Doz'} işareti kaldırıldı` });
      } else {
        const newLog = {
          id: uid('log'),
          medicationId,
          slotId,
          date,
          takenAt: new Date().toISOString(),
        };
        setData((prev) => ({
          ...prev,
          medicationLogs: [...prev.medicationLogs, newLog],
          medications: prev.medications.map((m) =>
            m.id === medicationId && typeof m.stockCount === 'number'
              ? { ...m, stockCount: Math.max(0, m.stockCount - 1) }
              : m
          ),
        }));

        if (med) {
          const slot = med.slots.find((s) => s.id === slotId);
          const dayIdx = getDayOfWeekIndex(date);
          let totalForDay = 0;
          let takenForDay = 0;
          for (const m of data.medications) {
            if (!m.active || !m.daysOfWeek.includes(dayIdx)) continue;
            for (const sl of m.slots) {
              totalForDay += 1;
              const wasTaken =
                (m.id === medicationId && sl.id === slotId) ||
                data.medicationLogs.some(
                  (l) => l.medicationId === m.id && l.slotId === sl.id && l.date === date
                );
              if (wasTaken) takenForDay += 1;
            }
          }
          const nextStock =
            typeof med.stockCount === 'number' ? Math.max(0, med.stockCount - 1) : undefined;
          void notifyMedicationTaken(data.telegramSettings, {
            medName: med.name,
            dosage: med.dosage,
            slotLabel: slot?.label ?? 'Doz',
            slotTime: slot?.time ?? '',
            takenToday: takenForDay,
            totalToday: totalForDay,
            stockCount: nextStock,
            lowStockThreshold: med.lowStockThreshold,
          });
        }

        showToast({
          message: `${med?.name ?? 'İlaç'} alındı`,
          tone: 'success',
          undoLabel: 'Geri Al',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              medicationLogs: prev.medicationLogs.filter((l) => l.id !== newLog.id),
              medications: prev.medications.map((m) =>
                m.id === medicationId && typeof m.stockCount === 'number'
                  ? { ...m, stockCount: m.stockCount + 1 }
                  : m
              ),
            }));
          },
        });
      }
    },
    [data.medicationLogs, data.medications, data.telegramSettings, showToast]
  );

  const adjustMedicationStock = useCallback(
    (id: string, delta: number) => {
      setData((prev) => ({
        ...prev,
        medications: prev.medications.map((m) =>
          m.id === id
            ? { ...m, stockCount: Math.max(0, (m.stockCount ?? 0) + delta) }
            : m
        ),
      }));
      if (delta > 0) {
        showToast({ message: `Stok +${delta} yenilendi`, tone: 'success' });
      }
    },
    [showToast]
  );

  // Deadlines
  const addDeadline = useCallback(
    (deadline: Omit<Deadline, 'id' | 'createdAt' | 'completed'>) => {
      const item: Deadline = {
        ...deadline,
        id: uid('dl'),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        deadlines: [...prev.deadlines, item],
      }));
      showToast({ message: 'Tarih eklendi', tone: 'success' });
    },
    [showToast]
  );

  const updateDeadline = useCallback((id: string, patch: Partial<Deadline>) => {
    setData((prev) => ({
      ...prev,
      deadlines: prev.deadlines.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }, []);

  const deleteDeadline = useCallback(
    (id: string) => {
      const removed = latestDataRef.current.deadlines.find((x) => x.id === id);
      setData((prev) => ({
        ...prev,
        deadlines: prev.deadlines.filter((d) => d.id !== id),
      }));
      showToast({
        message: 'Tarih silindi',
        undoLabel: 'Geri Al',
        onUndo: removed
          ? () => setData((prev) => ({ ...prev, deadlines: [...prev.deadlines, removed] }))
          : undefined,
      });
    },
    [showToast]
  );

  const toggleDeadlineComplete = useCallback(
    (id: string) => {
      haptic();
      const target = data.deadlines.find((d) => d.id === id);
      if (!target) return;

      if (!target.completed && target.recurrence !== 'none') {
        const previousDate = target.dueDate;
        const nextDate = advanceRecurrenceDate(target.dueDate, target.recurrence);
        setData((prev) => ({
          ...prev,
          deadlines: prev.deadlines.map((d) =>
            d.id === id ? { ...d, dueDate: nextDate } : d
          ),
        }));
        void notifyDeadlineCompleted(data.telegramSettings, {
          title: target.title,
          nextDate,
        });
        showToast({
          message: `${target.title} sonraki döneme taşındı`,
          tone: 'success',
          undoLabel: 'Geri Al',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              deadlines: prev.deadlines.map((d) =>
                d.id === id ? { ...d, dueDate: previousDate } : d
              ),
            }));
          },
        });
        return;
      }

      const nextCompleted = !target.completed;
      setData((prev) => ({
        ...prev,
        deadlines: prev.deadlines.map((d) =>
          d.id === id ? { ...d, completed: nextCompleted } : d
        ),
      }));
      if (nextCompleted) {
        void notifyDeadlineCompleted(data.telegramSettings, { title: target.title });
        showToast({
          message: `${target.title} tamamlandı`,
          tone: 'success',
          undoLabel: 'Geri Al',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              deadlines: prev.deadlines.map((d) =>
                d.id === id ? { ...d, completed: false } : d
              ),
            }));
          },
        });
      }
    },
    [data.deadlines, data.telegramSettings, showToast]
  );

  // Tasks
  const addTask = useCallback(
    (task: Omit<TaskItem, 'id' | 'createdAt' | 'completed'>) => {
      const newTask: TaskItem = {
        ...task,
        id: uid('task'),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      showToast({ message: 'Görev eklendi', tone: 'success' });
    },
    [showToast]
  );

  const updateTask = useCallback((id: string, patch: Partial<TaskItem>) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTask = useCallback(
    (id: string) => {
      const removed = latestDataRef.current.tasks.find((x) => x.id === id);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      showToast({
        message: 'Görev silindi',
        undoLabel: 'Geri Al',
        onUndo: removed
          ? () => setData((prev) => ({ ...prev, tasks: [...prev.tasks, removed] }))
          : undefined,
      });
    },
    [showToast]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      haptic();
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      const next = !target.completed;

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? { ...t, completed: next, completedAt: next ? new Date().toISOString() : undefined }
            : t
        ),
      }));

      if (next) {
        void notifyTaskCompleted(data.telegramSettings, { title: target.title });
        showToast({
          message: 'Görev tamamlandı',
          tone: 'success',
          undoLabel: 'Geri Al',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === id ? { ...t, completed: false, completedAt: undefined } : t
              ),
            }));
          },
        });
      }
    },
    [data.tasks, data.telegramSettings, showToast]
  );

  const postponeTaskTomorrow = useCallback(
    (id: string) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      const prevDate = target.dueDate;
      const tomorrow = addDays(getTodayKey(), 1);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, dueDate: tomorrow } : t)),
      }));
      showToast({
        message: 'Görev yarına ertelendi',
        undoLabel: 'Geri Al',
        onUndo: () => {
          setData((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? { ...t, dueDate: prevDate } : t)),
          }));
        },
      });
    },
    [data.tasks, showToast]
  );

  // Notes
  const addNote = useCallback(
    (note: Omit<NoteItem, 'id' | 'updatedAt'>) => {
      const newNote: NoteItem = {
        ...note,
        id: uid('note'),
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        notes: [newNote, ...prev.notes],
      }));
      showToast({ message: 'Not kaydedildi', tone: 'success' });
    },
    [showToast]
  );

  const updateNote = useCallback((id: string, patch: Partial<NoteItem>) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const deleteNote = useCallback(
    (id: string) => {
      const removed = latestDataRef.current.notes.find((x) => x.id === id);
      setData((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast({
        message: 'Not silindi',
        undoLabel: 'Geri Al',
        onUndo: removed
          ? () => setData((prev) => ({ ...prev, notes: [...prev.notes, removed] }))
          : undefined,
      });
    },
    [showToast]
  );

  const toggleNotePin = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const toggleNoteChecklistItem = useCallback((noteId: string, itemId: string) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => {
        if (n.id !== noteId || !n.checklist) return n;
        return {
          ...n,
          updatedAt: new Date().toISOString(),
          checklist: n.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
        };
      }),
    }));
  }, []);

  // Custom module items
  const addCustomItem = useCallback(
    (item: Omit<CustomItem, 'id' | 'createdAt' | 'completed'>) => {
      const newItem: CustomItem = {
        ...item,
        id: uid('ci'),
        completed: false,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        customItems: [newItem, ...prev.customItems],
      }));
      showToast({ message: 'Kayıt eklendi', tone: 'success' });
    },
    [showToast]
  );

  const updateCustomItem = useCallback((id: string, patch: Partial<CustomItem>) => {
    setData((prev) => ({
      ...prev,
      customItems: prev.customItems.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  }, []);

  const deleteCustomItem = useCallback(
    (id: string) => {
      const removed = latestDataRef.current.customItems.find((x) => x.id === id);
      setData((prev) => ({
        ...prev,
        customItems: prev.customItems.filter((i) => i.id !== id),
      }));
      showToast({
        message: 'Kayıt silindi',
        undoLabel: 'Geri Al',
        onUndo: removed
          ? () => setData((prev) => ({ ...prev, customItems: [...prev.customItems, removed] }))
          : undefined,
      });
    },
    [showToast]
  );

  const toggleCustomItemHabitToday = useCallback(
    (id: string, date: string = getTodayKey()) => {
      haptic();
      setData((prev) => ({
        ...prev,
        customItems: prev.customItems.map((item) => {
          if (item.id !== id) return item;
          const dates = item.completedDates ?? [];
          const has = dates.includes(date);
          return {
            ...item,
            completedDates: has ? dates.filter((d) => d !== date) : [...dates, date],
          };
        }),
      }));
    },
    []
  );

  const toggleCustomItemComplete = useCallback((id: string) => {
    haptic();
    setData((prev) => ({
      ...prev,
      customItems: prev.customItems.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
  }, []);

  // Modules Config
  const toggleModuleEnabled = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      modules: prev.modules.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)),
    }));
  }, []);

  const reorderModule = useCallback((id: string, direction: 'up' | 'down') => {
    setData((prev) => {
      const sorted = [...prev.modules].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((m) => m.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const copy = [...sorted];
      const temp = copy[idx];
      copy[idx] = copy[swapIdx];
      copy[swapIdx] = temp;
      return {
        ...prev,
        modules: copy.map((m, i) => ({ ...m, order: i })),
      };
    });
  }, []);

  const updateModule = useCallback((id: string, patch: Partial<ModuleConfig>) => {
    setData((prev) => ({
      ...prev,
      modules: prev.modules.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const addCustomModule = useCallback(
    (input: {
      name: string;
      template: CustomTemplateType;
      icon: string;
      color: ModuleAccentColor;
      description?: string;
    }) => {
      const newMod: ModuleConfig = {
        id: uid('mod'),
        name: input.name.trim(),
        icon: input.icon,
        color: input.color,
        enabled: true,
        order: data.modules.length,
        isCustom: true,
        template: input.template,
        description: input.description?.trim() || undefined,
      };
      setData((prev) => ({
        ...prev,
        modules: [...prev.modules, newMod],
      }));
      showToast({ message: `"${newMod.name}" modülü oluşturuldu`, tone: 'success' });
      return newMod;
    },
    [data.modules.length, showToast]
  );

  const deleteCustomModule = useCallback(
    (id: string) => {
      const before = latestDataRef.current;
      const removedModule = before.modules.find((m) => m.id === id && m.isCustom);
      const removedItems = before.customItems.filter((i) => i.moduleId === id);
      setData((prev) => ({
        ...prev,
        modules: prev.modules
          .filter((m) => !(m.id === id && m.isCustom))
          .map((m, i) => ({ ...m, order: i })),
        customItems: prev.customItems.filter((i) => i.moduleId !== id),
      }));
      showToast({
        message: 'Özel modül silindi',
        undoLabel: 'Geri Al',
        onUndo: removedModule
          ? () =>
              setData((prev) => {
                const sorted = [...prev.modules].sort((a, b) => a.order - b.order);
                sorted.splice(Math.min(removedModule.order, sorted.length), 0, removedModule);
                return {
                  ...prev,
                  modules: sorted.map((m, i) => ({ ...m, order: i })),
                  customItems: [...prev.customItems, ...removedItems],
                };
              })
          : undefined,
      });
    },
    [showToast]
  );

  // Telegram & Data
  const updateTelegramSettings = useCallback((patch: Partial<TelegramSettings>) => {
    setData((prev) => ({
      ...prev,
      telegramSettings: { ...prev.telegramSettings, ...patch },
    }));
  }, []);

  const sendDailyReportNow = useCallback(async () => {
    const current = latestDataRef.current;
    const msg = buildDailyReportMessage(current);
    const res = await sendTelegramMessage(current.telegramSettings, msg);
    if (res.ok) {
      showToast({ message: "Günlük rapor Telegram'a gönderildi", tone: 'success' });
    } else {
      showToast({
        message: res.error || 'Günlük rapor gönderilemedi',
        tone: 'danger',
      });
    }
    return res;
  }, [showToast]);

  const exportDataJson = useCallback(() => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importDataJson = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppDataState>;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.modules)) {
          return { ok: false, error: 'Geçersiz Ritim yedek dosyası formatı.' };
        }
        setData({
          version: 1,
          modules: parsed.modules,
          medications: Array.isArray(parsed.medications) ? parsed.medications : [],
          medicationLogs: Array.isArray(parsed.medicationLogs) ? parsed.medicationLogs : [],
          deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          notes: Array.isArray(parsed.notes) ? parsed.notes : [],
          customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
          telegramSettings: {
            ...DEFAULT_TELEGRAM_SETTINGS,
            ...(parsed.telegramSettings ?? {}),
          },
        });
        showToast({ message: 'Veriler başarıyla içe aktarıldı', tone: 'success' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'JSON dosyası okunamadı.' };
      }
    },
    [showToast]
  );

  const resetToSeed = useCallback(() => {
    setData(createSeedData());
    setActiveView('today');
    showToast({ message: 'Örnek veriler geri yüklendi', tone: 'success' });
  }, [showToast]);

  const clearAllData = useCallback(() => {
    setData(createEmptyData());
    setActiveView('today');
    showToast({ message: 'Tüm kayıtlar temizlendi' });
  }, [showToast]);

  const value: AppContextValue = {
    data,
    activeView,
    setActiveView,
    quickAddOpen,
    quickAddDefaultType,
    quickAddDefaultDate,
    openQuickAdd,
    closeQuickAdd,
    toasts,
    dismissToast,
    showToast,
    confirm,
    confirmRequest,
    resolveConfirm,
    user,
    authLoading,
    signOut,
    syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    orderedModules,
    enabledModules,
    addMedication,
    updateMedication,
    deleteMedication,
    toggleMedicationSlot,
    adjustMedicationStock,
    isSlotTaken,
    addDeadline,
    updateDeadline,
    deleteDeadline,
    toggleDeadlineComplete,
    addTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
    postponeTaskTomorrow,
    addNote,
    updateNote,
    deleteNote,
    toggleNotePin,
    toggleNoteChecklistItem,
    addCustomItem,
    updateCustomItem,
    deleteCustomItem,
    toggleCustomItemHabitToday,
    toggleCustomItemComplete,
    toggleModuleEnabled,
    reorderModule,
    updateModule,
    addCustomModule,
    deleteCustomModule,
    updateTelegramSettings,
    sendDailyReportNow,
    exportDataJson,
    importDataJson,
    resetToSeed,
    clearAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
