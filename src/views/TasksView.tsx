import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, CheckSquare, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatShortDate, getTodayKey } from '../lib/date';
import type { TaskItem, TaskPriority } from '../types';

type TaskFilter = 'active' | 'today' | 'completed';

export const TasksView: React.FC = () => {
  const {
    data,
    addTask,
    updateTask,
    toggleTaskComplete,
    postponeTaskTomorrow,
    deleteTask,
    confirm,
  } = useApp();

  const askDeleteTask = async (item: { id: string; title: string }) => {
    const ok = await confirm({ title: 'Görev silinsin mi?', message: `"${item.title}" silinecek.` });
    if (ok) deleteTask(item.id);
    return ok;
  };


  const [filter, setFilter] = useState<TaskFilter>('active');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [dueDate, setDueDate] = useState(getTodayKey());

  // Edit modal state
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('normal');
  const [editDueDate, setEditDueDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const todayKey = getTodayKey();

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditDueDate(task.dueDate ?? '');
    setEditNotes(task.notes ?? '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    updateTask(editingTask.id, {
      title: editTitle.trim(),
      priority: editPriority,
      dueDate: editDueDate || undefined,
      notes: editNotes.trim() || undefined,
    });
    setEditingTask(null);
  };

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      priority,
      dueDate: dueDate || undefined,
    });
    setTitle('');
  };

  const filteredTasks = useMemo(() => {
    const pWeight: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };
    let list = [...data.tasks];

    if (filter === 'active') {
      list = list.filter((t) => !t.completed);
    } else if (filter === 'today') {
      list = list.filter((t) => !t.completed && t.dueDate === todayKey);
    } else {
      list = list.filter((t) => t.completed);
    }

    return list.sort((a, b) => {
      if (filter === 'completed') {
        return (b.completedAt ?? '').localeCompare(a.completedAt ?? '');
      }
      if (pWeight[a.priority] !== pWeight[b.priority]) {
        return pWeight[a.priority] - pWeight[b.priority];
      }
      return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
    });
  }, [data.tasks, filter, todayKey]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">Görevler</h1>
        <p className="text-sm text-[#9C988E] mt-1">
          Aklındakileri hızla ekle, yetişmeyenleri tek tıkla yarına aktar.
        </p>
      </div>

      {/* Inline Quick Add */}
      <form
        onSubmit={handleQuickCreate}
        className="rounded-2xl bg-[#1A1A17] border hairline p-3 sm:p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Görev ekle ve Enter'a bas..."
            className="flex-1 bg-transparent px-2 py-1 text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#E5A95C] text-[#121210] text-xs font-semibold hover:bg-[#ebb66f] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            Ekle
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1 border-t hairline">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'high', label: 'Önemli', dot: 'bg-[#E07A68]' },
                { id: 'normal', label: 'Normal', dot: 'bg-[#E5A95C]' },
                { id: 'low', label: 'Düşük', dot: 'bg-[#66635B]' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriority(p.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  priority === p.id
                    ? 'bg-[#22221E] text-[#F3F1EC]'
                    : 'text-[#9C988E] hover:text-[#F3F1EC]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="ml-auto px-2.5 py-1 rounded-lg bg-[#121210] border hairline text-xs font-mono text-[#9C988E] focus:outline-none"
          />
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#1A1A17] border hairline">
        {(
          [
            { id: 'active', label: 'Aktif' },
            { id: 'today', label: 'Bugün' },
            { id: 'completed', label: 'Tamamlanan' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filter === tab.id
                ? 'bg-[#22221E] text-[#F3F1EC]'
                : 'text-[#9C988E] hover:text-[#F3F1EC]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl bg-[#1A1A17] border hairline p-8 text-center space-y-2">
          <CheckSquare className="w-7 h-7 text-[#66635B] mx-auto" strokeWidth={1.5} />
          <p className="text-sm text-[#9C988E]">
            {filter === 'completed'
              ? 'Henüz tamamlanmış görev yok.'
              : 'Bu görünümde bekleyen görev yok.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
          {filteredTasks.map((task) => {
            const priorityDot =
              task.priority === 'high'
                ? 'bg-[#E07A68]'
                : task.priority === 'normal'
                ? 'bg-[#E5A95C]'
                : 'bg-[#66635B]';

            const isOverdue = !task.completed && task.dueDate && task.dueDate < todayKey;

            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/60 transition-colors group"
              >
                <div
                  onClick={() => toggleTaskComplete(task.id)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer select-none"
                >
                  <button
                    type="button"
                    className={`tap-check w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      task.completed
                        ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                        : 'border-white/[0.2] hover:border-[#E5A95C]'
                    }`}
                  >
                    {task.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-start sm:items-center gap-2">
                      <span className={`w-1.5 h-1.5 mt-2 sm:mt-0 rounded-full shrink-0 ${priorityDot}`} />
                      <span
                        className={`text-[15px] leading-snug line-clamp-2 break-words sm:truncate ${
                          task.completed ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    {(task.dueDate || task.notes) && (
                      <p
                        className={`text-xs font-mono mt-0.5 pl-3.5 truncate ${
                          isOverdue ? 'text-[#E07A68]' : 'text-[#9C988E]'
                        }`}
                      >
                        {task.dueDate
                          ? task.dueDate === todayKey
                            ? 'Bugün'
                            : formatShortDate(task.dueDate)
                          : ''}
                        {task.dueDate && task.notes ? ' · ' : ''}
                        {task.notes ? <span className="font-sans">{task.notes}</span> : null}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => postponeTaskTomorrow(task.id)}
                      title="Yarına ertele"
                      className="inline-flex items-center gap-1 text-xs text-[#66635B] hover:text-[#E5A95C] p-2 sm:px-2 sm:py-1.5 rounded-lg hover:bg-[#121210] transition-colors cursor-pointer"
                    >
                      <span className="hidden sm:inline">Yarına at</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    title="Düzenle"
                    aria-label="Görevi düzenle"
                    className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#121210] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void askDeleteTask(task)}
                    title="Sil"
                    aria-label="Görevi sil"
                    className="tap-icon p-2 rounded-lg text-[#9C988E] hover:text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingTask(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-6 animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-[#F3F1EC]">Görevi Düzenle</h2>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Görev</label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Tarih</label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Öncelik</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                  >
                    <option value="low">Düşük</option>
                    <option value="normal">Normal</option>
                    <option value="high">Önemli</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Not (opsiyonel)</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Kısa not..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (await askDeleteTask(editingTask)) setEditingTask(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#E07A68] hover:bg-[#E07A68]/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Sil
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTask(null)}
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
