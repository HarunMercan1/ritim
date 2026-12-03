export type BuiltinModuleId = 'medications' | 'deadlines' | 'tasks' | 'notes';
export type CustomTemplateType = 'habit' | 'countdown' | 'checklist';

export type ModuleAccentColor = 'gold' | 'sage' | 'coral' | 'ochre' | 'slate';

export interface ModuleConfig {
  id: string;
  name: string;
  icon: string;
  color: ModuleAccentColor;
  enabled: boolean;
  order: number;
  isCustom: boolean;
  template?: CustomTemplateType;
  description?: string;
}

export type SlotLabel = 'Sabah' | 'Öğle' | 'Akşam' | 'Gece';

export interface MedicationSlot {
  id: string;
  label: SlotLabel;
  time: string; // HH:MM
}

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  slots: MedicationSlot[];
  daysOfWeek: number[]; // 0 = Pzt .. 6 = Paz
  stockCount?: number;
  lowStockThreshold?: number;
  notes?: string;
  active: boolean;
  createdAt: string;
}

export interface MedicationLog {
  id: string;
  medicationId: string;
  slotId: string;
  date: string; // YYYY-MM-DD
  takenAt: string;
}

export type RecurrenceType = 'none' | 'monthly' | 'yearly';

export interface Deadline {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string;
  category: string;
  recurrence: RecurrenceType;
  remindDaysBefore: number;
  notes?: string;
  completed: boolean;
  createdAt: string;
}

export type TaskPriority = 'low' | 'normal' | 'high';

export interface TaskItem {
  id: string;
  title: string;
  priority: TaskPriority;
  dueDate?: string; // YYYY-MM-DD
  category?: string;
  notes?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface NoteChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  checklist?: NoteChecklistItem[];
  pinned: boolean;
  updatedAt: string;
}

export interface CustomItem {
  id: string;
  moduleId: string;
  title: string;
  subtitle?: string;
  dueDate?: string;
  completed: boolean;
  completedDates?: string[];
  createdAt: string;
}

export interface TelegramSettings {
  enabled: boolean;
  botToken: string;
  chatId: string;
  morningSummaryTime: string; // HH:MM
  remindMedications: boolean;
  remindDeadlines: boolean;
  notifyOnAction: boolean;
  eveningReportEnabled: boolean;
  eveningReportTime: string; // HH:MM
  timezone: string;
}

export interface ToastItem {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
  tone?: 'default' | 'success' | 'danger';
}

export interface AppDataState {
  version: number;
  modules: ModuleConfig[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  deadlines: Deadline[];
  tasks: TaskItem[];
  notes: NoteItem[];
  customItems: CustomItem[];
  telegramSettings: TelegramSettings;
}

export type ActiveView = 'today' | 'calendar' | 'settings' | string;
