import React, { useMemo, useState } from 'react';
import { Check, Edit3, Pin, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NoteChecklistItem, NoteItem } from '../types';

export const NotesView: React.FC = () => {
  const {
    data,
    addNote,
    updateNote,
    deleteNote,
    toggleNotePin,
    toggleNoteChecklistItem,
    confirm,
  } = useApp();

  const askDeleteNote = async (item: { id: string; title: string }) => {
    const ok = await confirm({ title: 'Not silinsin mi?', message: `"${item.title || 'Başlıksız not'}" silinecek.` });
    if (ok) deleteNote(item.id);
    return ok;
  };


  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NoteItem | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [checklist, setChecklist] = useState<NoteChecklistItem[]>([]);
  const [newCheckText, setNewCheckText] = useState('');
  const [pinned, setPinned] = useState(false);

  const sortedNotes = useMemo(() => {
    return [...data.notes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [data.notes]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setChecklist([]);
    setNewCheckText('');
    setPinned(false);
    setModalOpen(true);
  };

  const openEditModal = (note: NoteItem) => {
    setEditing(note);
    setTitle(note.title);
    setContent(note.content);
    setChecklist(note.checklist ?? []);
    setNewCheckText('');
    setPinned(note.pinned);
    setModalOpen(true);
  };

  const addChecklistRow = () => {
    if (!newCheckText.trim()) return;
    setChecklist((prev) => [
      ...prev,
      { id: `chk-${Date.now()}`, text: newCheckText.trim(), done: false },
    ]);
    setNewCheckText('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim() && checklist.length === 0) return;

    const payload = {
      title: title.trim() || 'Not',
      content: content.trim(),
      checklist: checklist.length > 0 ? checklist : undefined,
      pinned,
    };

    if (editing) {
      updateNote(editing.id, payload);
    } else {
      addNote(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">Notlar</h1>
          <p className="text-sm text-[#9C988E] mt-1">
            Hızlı notlar, doktor soruları ve kontrol listeleri.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.25} />
          Not Ekle
        </button>
      </div>

      {sortedNotes.length === 0 ? (
        <div className="rounded-2xl bg-[#1A1A17] border hairline p-8 text-center space-y-2">
          <StickyNote className="w-7 h-7 text-[#66635B] mx-auto" strokeWidth={1.5} />
          <p className="text-sm text-[#9C988E]">Henüz not eklenmemiş.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedNotes.map((note) => (
            <article
              key={note.id}
              className={`rounded-2xl bg-[#1A1A17] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                note.pinned ? 'border-[#E5A95C]/25' : 'hairline'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#F3F1EC] leading-snug">
                    {note.title}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleNotePin(note.id)}
                      title={note.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        note.pinned
                          ? 'text-[#E5A95C] bg-[#E5A95C]/12'
                          : 'text-[#66635B] hover:text-[#F3F1EC]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      className="tap-icon p-1.5 rounded-lg text-[#66635B] hover:text-[#F3F1EC] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void askDeleteNote(note)}
                      className="tap-icon p-1.5 rounded-lg text-[#66635B] hover:text-[#E07A68] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {note.content && (
                  <p className="text-sm text-[#9C988E] leading-relaxed whitespace-pre-line">
                    {note.content}
                  </p>
                )}

                {note.checklist && note.checklist.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {note.checklist.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleNoteChecklistItem(note.id, item.id)}
                        className="w-full flex items-center gap-2.5 text-left text-sm cursor-pointer group"
                      >
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            item.done
                              ? 'bg-[#7BB896] border-[#7BB896] text-[#121210]'
                              : 'border-white/[0.2] group-hover:border-[#E5A95C]'
                          }`}
                        >
                          {item.done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                        </span>
                        <span
                          className={
                            item.done ? 'line-through text-[#66635B]' : 'text-[#F3F1EC]'
                          }
                        >
                          {item.text}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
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
                {editing ? 'Notu Düzenle' : 'Yeni Not'}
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
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Not başlığı..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Not Metni</label>
                <textarea
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Serbest not..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] resize-none focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">
                  Kontrol Listesi Maddeleri
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChecklistRow();
                      }
                    }}
                    placeholder="Madde ekle..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addChecklistRow}
                    className="px-3 py-2 rounded-xl bg-[#22221E] border hairline text-xs text-[#F3F1EC] cursor-pointer"
                  >
                    Ekle
                  </button>
                </div>
                {checklist.length > 0 && (
                  <div className="space-y-1.5">
                    {checklist.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#121210] border hairline text-xs"
                      >
                        <span className="text-[#F3F1EC]">{c.text}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => prev.filter((item) => item.id !== c.id))
                          }
                          className="text-[#66635B] hover:text-[#E07A68] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#9C988E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[#E5A95C]"
                  />
                  Üste sabitle
                </label>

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
