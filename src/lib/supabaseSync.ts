import type {
  AppDataState,
  CustomItem,
  CustomTemplateType,
  Deadline,
  Medication,
  MedicationLog,
  MedicationSlot,
  ModuleAccentColor,
  ModuleConfig,
  NoteChecklistItem,
  NoteItem,
  RecurrenceType,
  TaskItem,
  TaskPriority,
  TelegramSettings,
} from '../types';
import { DEFAULT_MODULES, DEFAULT_TELEGRAM_SETTINGS } from './seed';
import { supabase } from './supabase';

export interface SyncedIdSnapshot {
  modules: string[];
  medications: string[];
  medicationLogs: string[];
  deadlines: string[];
  tasks: string[];
  notes: string[];
  customItems: string[];
}

export const EMPTY_SNAPSHOT: SyncedIdSnapshot = {
  modules: [],
  medications: [],
  medicationLogs: [],
  deadlines: [],
  tasks: [],
  notes: [],
  customItems: [],
};

export function extractIdSnapshot(state: AppDataState): SyncedIdSnapshot {
  return {
    modules: state.modules.map((m) => m.id),
    medications: state.medications.map((m) => m.id),
    medicationLogs: state.medicationLogs.map((l) => l.id),
    deadlines: state.deadlines.map((d) => d.id),
    tasks: state.tasks.map((t) => t.id),
    notes: state.notes.map((n) => n.id),
    customItems: state.customItems.map((c) => c.id),
  };
}

interface ModuleRow {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  enabled: boolean;
  sort_order: number;
  is_custom: boolean;
  template: string | null;
  description: string | null;
}

interface MedicationRow {
  id: string;
  user_id: string;
  name: string;
  dosage: string;
  slots: MedicationSlot[] | null;
  days_of_week: number[] | null;
  stock_count: number | null;
  low_stock_threshold: number | null;
  notes: string | null;
  active: boolean;
  created_at: string;
}

interface MedicationLogRow {
  id: string;
  user_id: string;
  medication_id: string;
  slot_id: string;
  log_date: string;
  taken_at: string;
}

interface DeadlineRow {
  id: string;
  user_id: string;
  title: string;
  due_date: string;
  due_time: string | null;
  category: string;
  recurrence: string;
  remind_days_before: number;
  notes: string | null;
  completed: boolean;
  created_at: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  priority: string;
  due_date: string | null;
  category: string | null;
  notes: string | null;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

interface NoteRow {
  id: string;
  user_id: string;
  title: string;
  content: string;
  checklist: NoteChecklistItem[] | null;
  pinned: boolean;
  updated_at: string;
}

interface CustomItemRow {
  id: string;
  user_id: string;
  module_id: string;
  title: string;
  subtitle: string | null;
  due_date: string | null;
  completed: boolean;
  completed_dates: string[] | null;
  created_at: string;
}

interface TelegramSettingsRow {
  user_id: string;
  enabled: boolean;
  bot_token: string;
  chat_id: string;
  morning_summary_time: string;
  remind_medications: boolean;
  remind_deadlines: boolean;
  notify_on_action?: boolean;
  evening_report_enabled?: boolean;
  evening_report_time?: string;
  timezone: string;
}

export async function fetchCloudState(userId: string): Promise<{
  state: AppDataState | null;
  snapshot: SyncedIdSnapshot;
  isEmpty: boolean;
}> {
  if (!supabase) {
    throw new Error('Supabase istemcisi yapılandırılmamış.');
  }

  const [
    modRes,
    medRes,
    logRes,
    dlRes,
    taskRes,
    noteRes,
    customRes,
    tgRes,
  ] = await Promise.all([
    supabase.from('modules').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('medications').select('*').eq('user_id', userId),
    supabase.from('medication_logs').select('*').eq('user_id', userId),
    supabase.from('deadlines').select('*').eq('user_id', userId),
    supabase.from('tasks').select('*').eq('user_id', userId),
    supabase.from('notes').select('*').eq('user_id', userId),
    supabase.from('custom_items').select('*').eq('user_id', userId),
    supabase.from('telegram_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  const errors = [
    modRes.error,
    medRes.error,
    logRes.error,
    dlRes.error,
    taskRes.error,
    noteRes.error,
    customRes.error,
    tgRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0]?.message ?? 'Buluttan veri okunamadı.');
  }

  const modRows = (modRes.data ?? []) as ModuleRow[];
  const medRows = (medRes.data ?? []) as MedicationRow[];
  const logRows = (logRes.data ?? []) as MedicationLogRow[];
  const dlRows = (dlRes.data ?? []) as DeadlineRow[];
  const taskRows = (taskRes.data ?? []) as TaskRow[];
  const noteRows = (noteRes.data ?? []) as NoteRow[];
  const customRows = (customRes.data ?? []) as CustomItemRow[];
  const tgRow = (tgRes.data ?? null) as TelegramSettingsRow | null;

  const isEmpty =
    modRows.length === 0 &&
    medRows.length === 0 &&
    logRows.length === 0 &&
    dlRows.length === 0 &&
    taskRows.length === 0 &&
    noteRows.length === 0 &&
    customRows.length === 0 &&
    !tgRow;

  if (isEmpty) {
    return { state: null, snapshot: EMPTY_SNAPSHOT, isEmpty: true };
  }

  const modules: ModuleConfig[] =
    modRows.length > 0
      ? modRows.map((r) => ({
          id: r.id,
          name: r.name,
          icon: r.icon,
          color: (r.color as ModuleAccentColor) || 'gold',
          enabled: r.enabled,
          order: r.sort_order,
          isCustom: r.is_custom,
          template: (r.template as CustomTemplateType | null) ?? undefined,
          description: r.description ?? undefined,
        }))
      : DEFAULT_MODULES.map((m) => ({ ...m }));

  const medications: Medication[] = medRows.map((r) => ({
    id: r.id,
    name: r.name,
    dosage: r.dosage,
    slots: Array.isArray(r.slots) ? r.slots : [],
    daysOfWeek: Array.isArray(r.days_of_week) ? r.days_of_week : [0, 1, 2, 3, 4, 5, 6],
    stockCount: r.stock_count ?? undefined,
    lowStockThreshold: r.low_stock_threshold ?? undefined,
    notes: r.notes ?? undefined,
    active: r.active,
    createdAt: r.created_at,
  }));

  const medicationLogs: MedicationLog[] = logRows.map((r) => ({
    id: r.id,
    medicationId: r.medication_id,
    slotId: r.slot_id,
    date: r.log_date,
    takenAt: r.taken_at,
  }));

  const deadlines: Deadline[] = dlRows.map((r) => ({
    id: r.id,
    title: r.title,
    dueDate: r.due_date,
    dueTime: r.due_time ?? undefined,
    category: r.category,
    recurrence: (r.recurrence as RecurrenceType) || 'none',
    remindDaysBefore: r.remind_days_before,
    notes: r.notes ?? undefined,
    completed: r.completed,
    createdAt: r.created_at,
  }));

  const tasks: TaskItem[] = taskRows.map((r) => ({
    id: r.id,
    title: r.title,
    priority: (r.priority as TaskPriority) || 'normal',
    dueDate: r.due_date ?? undefined,
    category: r.category ?? undefined,
    notes: r.notes ?? undefined,
    completed: r.completed,
    completedAt: r.completed_at ?? undefined,
    createdAt: r.created_at,
  }));

  const notes: NoteItem[] = noteRows.map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content,
    checklist: Array.isArray(r.checklist) ? r.checklist : undefined,
    pinned: r.pinned,
    updatedAt: r.updated_at,
  }));

  const customItems: CustomItem[] = customRows.map((r) => ({
    id: r.id,
    moduleId: r.module_id,
    title: r.title,
    subtitle: r.subtitle ?? undefined,
    dueDate: r.due_date ?? undefined,
    completed: r.completed,
    completedDates: Array.isArray(r.completed_dates) ? r.completed_dates : [],
    createdAt: r.created_at,
  }));

  const telegramSettings: TelegramSettings = tgRow
    ? {
        enabled: tgRow.enabled,
        botToken: tgRow.bot_token,
        chatId: tgRow.chat_id,
        morningSummaryTime: tgRow.morning_summary_time,
        remindMedications: tgRow.remind_medications,
        remindDeadlines: tgRow.remind_deadlines,
        notifyOnAction: tgRow.notify_on_action ?? true,
        eveningReportEnabled: tgRow.evening_report_enabled ?? true,
        eveningReportTime: tgRow.evening_report_time ?? '21:30',
        timezone: tgRow.timezone,
      }
    : { ...DEFAULT_TELEGRAM_SETTINGS };

  const state: AppDataState = {
    version: 1,
    modules,
    medications,
    medicationLogs,
    deadlines,
    tasks,
    notes,
    customItems,
    telegramSettings,
  };

  return {
    state,
    snapshot: extractIdSnapshot(state),
    isEmpty: false,
  };
}

async function syncTableCollection<T extends { id: string }>(
  table: string,
  userId: string,
  rows: T[],
  previousIds: string[]
) {
  if (!supabase) return;

  if (rows.length > 0) {
    const { error: upsertErr } = await supabase
      .from(table)
      .upsert(rows, { onConflict: 'user_id,id' });
    if (upsertErr) throw new Error(upsertErr.message);
  }

  const currentSet = new Set(rows.map((r) => r.id));
  const removedIds = previousIds.filter((id) => !currentSet.has(id));
  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from(table)
      .delete()
      .eq('user_id', userId)
      .in('id', removedIds);
    if (delErr) throw new Error(delErr.message);
  }
}

export async function pushCloudState(
  userId: string,
  state: AppDataState,
  previousSnapshot: SyncedIdSnapshot
): Promise<SyncedIdSnapshot> {
  if (!supabase) {
    throw new Error('Supabase istemcisi yapılandırılmamış.');
  }

  const moduleRows: ModuleRow[] = state.modules.map((m) => ({
    id: m.id,
    user_id: userId,
    name: m.name,
    icon: m.icon,
    color: m.color,
    enabled: m.enabled,
    sort_order: m.order,
    is_custom: m.isCustom,
    template: m.template ?? null,
    description: m.description ?? null,
  }));

  const medRows: MedicationRow[] = state.medications.map((m) => ({
    id: m.id,
    user_id: userId,
    name: m.name,
    dosage: m.dosage,
    slots: m.slots,
    days_of_week: m.daysOfWeek,
    stock_count: typeof m.stockCount === 'number' ? m.stockCount : null,
    low_stock_threshold: typeof m.lowStockThreshold === 'number' ? m.lowStockThreshold : null,
    notes: m.notes ?? null,
    active: m.active,
    created_at: m.createdAt,
  }));

  const logRows: MedicationLogRow[] = state.medicationLogs.map((l) => ({
    id: l.id,
    user_id: userId,
    medication_id: l.medicationId,
    slot_id: l.slotId,
    log_date: l.date,
    taken_at: l.takenAt,
  }));

  const deadlineRows: DeadlineRow[] = state.deadlines.map((d) => ({
    id: d.id,
    user_id: userId,
    title: d.title,
    due_date: d.dueDate,
    due_time: d.dueTime ?? null,
    category: d.category,
    recurrence: d.recurrence,
    remind_days_before: d.remindDaysBefore,
    notes: d.notes ?? null,
    completed: d.completed,
    created_at: d.createdAt,
  }));

  const taskRows: TaskRow[] = state.tasks.map((t) => ({
    id: t.id,
    user_id: userId,
    title: t.title,
    priority: t.priority,
    due_date: t.dueDate ?? null,
    category: t.category ?? null,
    notes: t.notes ?? null,
    completed: t.completed,
    completed_at: t.completedAt ?? null,
    created_at: t.createdAt,
  }));

  const noteRows: NoteRow[] = state.notes.map((n) => ({
    id: n.id,
    user_id: userId,
    title: n.title,
    content: n.content,
    checklist: n.checklist ?? null,
    pinned: n.pinned,
    updated_at: n.updatedAt,
  }));

  const customRows: CustomItemRow[] = state.customItems.map((c) => ({
    id: c.id,
    user_id: userId,
    module_id: c.moduleId,
    title: c.title,
    subtitle: c.subtitle ?? null,
    due_date: c.dueDate ?? null,
    completed: c.completed,
    completed_dates: c.completedDates ?? [],
    created_at: c.createdAt,
  }));

  const tgRow: TelegramSettingsRow & { updated_at: string } = {
    user_id: userId,
    enabled: state.telegramSettings.enabled,
    bot_token: state.telegramSettings.botToken,
    chat_id: state.telegramSettings.chatId,
    morning_summary_time: state.telegramSettings.morningSummaryTime,
    remind_medications: state.telegramSettings.remindMedications,
    remind_deadlines: state.telegramSettings.remindDeadlines,
    notify_on_action: state.telegramSettings.notifyOnAction,
    evening_report_enabled: state.telegramSettings.eveningReportEnabled,
    evening_report_time: state.telegramSettings.eveningReportTime,
    timezone: state.telegramSettings.timezone,
    updated_at: new Date().toISOString(),
  };

  await Promise.all([
    syncTableCollection('modules', userId, moduleRows, previousSnapshot.modules),
    syncTableCollection('medications', userId, medRows, previousSnapshot.medications),
    syncTableCollection('medication_logs', userId, logRows, previousSnapshot.medicationLogs),
    syncTableCollection('deadlines', userId, deadlineRows, previousSnapshot.deadlines),
    syncTableCollection('tasks', userId, taskRows, previousSnapshot.tasks),
    syncTableCollection('notes', userId, noteRows, previousSnapshot.notes),
    syncTableCollection('custom_items', userId, customRows, previousSnapshot.customItems),
    supabase
      .from('telegram_settings')
      .upsert(tgRow, { onConflict: 'user_id' })
      .then(({ error }) => {
        if (error) throw new Error(error.message);
      }),
  ]);

  return extractIdSnapshot(state);
}
