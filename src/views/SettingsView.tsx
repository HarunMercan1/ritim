import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Database,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { ACCENT_COLORS, getAccent } from '../lib/styles';
import type { CustomTemplateType, ModuleAccentColor, ModuleConfig } from '../types';
import { IconPicker, ModuleIcon } from '../components/IconPicker';

type SettingsTab = 'modules' | 'telegram' | 'data';

export const SettingsView: React.FC = () => {
  const {
    data,
    orderedModules,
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
    showToast,
    setActiveView,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    confirm,
  } = useApp();

  const askDeleteModule = async (mod: { id: string; name: string }) => {
    const count = data.customItems.filter((i) => i.moduleId === mod.id).length;
    const ok = await confirm({
      title: 'Modül silinsin mi?',
      message: `"${mod.name}" modülü${count > 0 ? ` ve içindeki ${count} kayıt` : ''} silinecek.`,
    });
    if (ok) deleteCustomModule(mod.id);
  };


  const [tab, setTab] = useState<SettingsTab>('modules');

  // Module create/edit modal
  const [modModalOpen, setModModalOpen] = useState(false);
  const [editingMod, setEditingMod] = useState<ModuleConfig | null>(null);
  const [modName, setModName] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [modTemplate, setModTemplate] = useState<CustomTemplateType>('habit');
  const [modIcon, setModIcon] = useState('flame');
  const [modColor, setModColor] = useState<ModuleAccentColor>('gold');

  // Telegram guide & test state
  const [guideOpen, setGuideOpen] = useState(true);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [sendingDailyReport, setSendingDailyReport] = useState(false);
  const [telegramResult, setTelegramResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Import file ref & clear confirm
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const openNewModuleModal = () => {
    setEditingMod(null);
    setModName('');
    setModDesc('');
    setModTemplate('habit');
    setModIcon('flame');
    setModColor('gold');
    setModModalOpen(true);
  };

  const openEditModuleModal = (mod: ModuleConfig) => {
    setEditingMod(mod);
    setModName(mod.name);
    setModDesc(mod.description ?? '');
    setModTemplate(mod.template ?? 'habit');
    setModIcon(mod.icon);
    setModColor(mod.color);
    setModModalOpen(true);
  };

  const handleSaveModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;

    if (editingMod) {
      updateModule(editingMod.id, {
        name: modName.trim(),
        description: modDesc.trim() || undefined,
        icon: modIcon,
        color: modColor,
      });
      showToast({ message: 'Modül güncellendi', tone: 'success' });
    } else {
      const created = addCustomModule({
        name: modName.trim(),
        description: modDesc.trim() || undefined,
        template: modTemplate,
        icon: modIcon,
        color: modColor,
      });
      setActiveView(created.id);
    }
    setModModalOpen(false);
  };

  const handleTestTelegram = async () => {
    const { botToken, chatId } = data.telegramSettings;
    if (!botToken.trim() || !chatId.trim()) {
      setTelegramResult({ ok: false, text: 'Önce Bot Token ve Chat ID alanlarını doldur.' });
      return;
    }

    setTestingTelegram(true);
    setTelegramResult(null);

    try {
      const text = [
        '🌿 *Ritim Bağlantı Testi Başarılı!*',
        '',
        'Telegram botun artık ilaç saatlerini ve yaklaşan tarihlerini buraya iletebilir.',
      ].join('\n');

      const res = await fetch(`https://api.telegram.org/bot${botToken.trim()}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text,
          parse_mode: 'Markdown',
        }),
      });

      const json = (await res.json()) as { ok: boolean; description?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.description || 'Telegram API hatası');
      }

      updateTelegramSettings({ enabled: true });
      setTelegramResult({
        ok: true,
        text: 'Test mesajı Telegram hesabına gönderildi!',
      });
    } catch (err) {
      setTelegramResult({
        ok: false,
        text:
          err instanceof Error
            ? `Gönderilemedi: ${err.message}`
            : 'Telegram ile bağlantı kurulamadı.',
      });
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleDownloadBackup = () => {
    const json = exportDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ritim-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ message: 'Yedek dosyası indirildi', tone: 'success' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importDataJson(text);
    if (!res.ok && res.error) {
      showToast({ message: res.error, tone: 'danger' });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F3F1EC]">
          Ayarlar & Modüller
        </h1>
        <p className="text-sm text-[#9C988E] mt-1">
          Modülleri özelleştir, Telegram hatırlatmalarını bağla veya verilerini yedekle.
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#1A1A17] border hairline">
        {(
          [
            { id: 'modules', label: 'Modüller' },
            { id: 'telegram', label: 'Telegram Botu' },
            { id: 'data', label: 'Veri & Supabase' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#22221E] text-[#F3F1EC]'
                : 'text-[#9C988E] hover:text-[#F3F1EC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MODULES */}
      {tab === 'modules' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-[#9C988E]">
              İstediğin modülü açıp kapatabilir, sırasını değiştirebilir veya sıfırdan yeni modül
              oluşturabilirsin.
            </p>
            <button
              type="button"
              onClick={openNewModuleModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-xs sm:text-sm font-semibold hover:bg-[#ebb66f] transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.25} />
              Yeni Modül Oluştur
            </button>
          </div>

          <div className="rounded-2xl bg-[#1A1A17] border hairline divide-y divide-white/[0.05] overflow-hidden">
            {orderedModules.map((mod, idx) => {
              const accent = getAccent(mod.color);
              return (
                <div
                  key={mod.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#22221E]/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl ${accent.bgClass} ${accent.textClass} border ${accent.borderClass} flex items-center justify-center shrink-0`}
                    >
                      <ModuleIcon name={mod.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#F3F1EC] truncate">
                          {mod.name}
                        </span>
                        {mod.isCustom && (
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#E5A95C]/12 text-[#E5A95C]">
                            Özel
                          </span>
                        )}
                      </div>
                      {mod.description && (
                        <p className="text-xs text-[#9C988E] truncate">{mod.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderModule(mod.id, 'up')}
                      title="Yukarı taşı"
                      className="tap-icon p-1.5 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedModules.length - 1}
                      onClick={() => reorderModule(mod.id, 'down')}
                      title="Aşağı taşı"
                      className="tap-icon p-1.5 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModuleModal(mod)}
                      title="Düzenle"
                      className="tap-icon p-1.5 rounded-lg text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    {mod.isCustom && (
                      <button
                        type="button"
                        onClick={() => void askDeleteModule(mod)}
                        title="Modülü sil"
                        className="tap-icon p-1.5 rounded-lg text-[#9C988E] hover:text-[#E07A68] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={mod.enabled}
                      onClick={() => toggleModuleEnabled(mod.id)}
                      className={`ml-1 w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                        mod.enabled ? 'bg-[#7BB896]' : 'bg-white/[0.12]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-[#121210] transition-transform ${
                          mod.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: TELEGRAM */}
      {tab === 'telegram' && (
        <div className="space-y-5">
          {/* Guide Accordion */}
          <div className="rounded-2xl bg-[#1A1A17] border hairline overflow-hidden">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-4 text-left cursor-pointer"
            >
              <div>
                <h2 className="text-sm font-semibold text-[#F3F1EC]">
                  1 Dakikada Telegram Botu Kurulumu
                </h2>
                <p className="text-xs text-[#9C988E] mt-0.5">
                  İlaç saati gelince ve her sabah özet mesajı almak için kişisel botunu bağla.
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#9C988E] transition-transform ${
                  guideOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {guideOpen && (
              <div className="px-5 pb-5 pt-1 border-t hairline space-y-2.5 text-xs text-[#9C988E] leading-relaxed">
                <p>
                  <strong className="text-[#F3F1EC]">1.</strong> Telegram&apos;da{' '}
                  <span className="font-mono text-[#E5A95C]">@BotFather</span> hesabına{' '}
                  <span className="font-mono text-[#F3F1EC]">/newbot</span> yazıp bot adını ver. Sana
                  verdiği <strong className="text-[#F3F1EC]">Bot Token</strong>&apos;ı aşağıya yapıştır.
                </p>
                <p>
                  <strong className="text-[#F3F1EC]">2.</strong> Oluşturduğun bota girip{' '}
                  <strong className="text-[#F3F1EC]">Start</strong> butonuna bas (ilk mesajı senin
                  atman gerekir).
                </p>
                <p>
                  <strong className="text-[#F3F1EC]">3.</strong>{' '}
                  <span className="font-mono text-[#E5A95C]">@userinfobot</span> hesabına mesaj atıp
                  kendi sayısal <strong className="text-[#F3F1EC]">Chat ID</strong> değerini al ve
                  aşağıya gir.
                </p>
              </div>
            )}
          </div>

          {/* Credentials & Options */}
          <div className="rounded-2xl bg-[#1A1A17] border hairline p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#F3F1EC]">Telegram Bildirimleri</span>
              <button
                type="button"
                role="switch"
                aria-checked={data.telegramSettings.enabled}
                onClick={() =>
                  updateTelegramSettings({ enabled: !data.telegramSettings.enabled })
                }
                className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                  data.telegramSettings.enabled ? 'bg-[#7BB896]' : 'bg-white/[0.12]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#121210] transition-transform ${
                    data.telegramSettings.enabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Bot Token</label>
                <input
                  type="password"
                  value={data.telegramSettings.botToken}
                  onChange={(e) => updateTelegramSettings({ botToken: e.target.value })}
                  placeholder="123456:ABC-DEF..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Chat ID</label>
                <input
                  type="text"
                  value={data.telegramSettings.chatId}
                  onChange={(e) => updateTelegramSettings({ chatId: e.target.value })}
                  placeholder="Örn: 987654321"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Sabah Özeti Saati</label>
                <input
                  type="time"
                  value={data.telegramSettings.morningSummaryTime}
                  onChange={(e) =>
                    updateTelegramSettings({ morningSummaryTime: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">
                  Akşam Günlük Rapor Saati
                </label>
                <input
                  type="time"
                  disabled={!data.telegramSettings.eveningReportEnabled}
                  value={data.telegramSettings.eveningReportTime}
                  onChange={(e) =>
                    updateTelegramSettings({ eveningReportTime: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121210] border hairline text-sm font-mono text-[#F3F1EC] disabled:opacity-40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-xs text-[#F3F1EC] cursor-pointer">
                <span>İlaç saati & unutulan doz uyarısı</span>
                <input
                  type="checkbox"
                  checked={data.telegramSettings.remindMedications}
                  onChange={(e) =>
                    updateTelegramSettings({ remindMedications: e.target.checked })
                  }
                  className="accent-[#7BB896]"
                />
              </label>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-xs text-[#F3F1EC] cursor-pointer">
                <span>Yaklaşan tarih uyarısı</span>
                <input
                  type="checkbox"
                  checked={data.telegramSettings.remindDeadlines}
                  onChange={(e) =>
                    updateTelegramSettings({ remindDeadlines: e.target.checked })
                  }
                  className="accent-[#7BB896]"
                />
              </label>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-xs text-[#F3F1EC] cursor-pointer">
                <span>İlaç içince / tamamlayınca anlık bildirim</span>
                <input
                  type="checkbox"
                  checked={data.telegramSettings.notifyOnAction}
                  onChange={(e) =>
                    updateTelegramSettings({ notifyOnAction: e.target.checked })
                  }
                  className="accent-[#7BB896]"
                />
              </label>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-xs text-[#F3F1EC] cursor-pointer">
                <span>Akşam günlük rapor özeti</span>
                <input
                  type="checkbox"
                  checked={data.telegramSettings.eveningReportEnabled}
                  onChange={(e) =>
                    updateTelegramSettings({ eveningReportEnabled: e.target.checked })
                  }
                  className="accent-[#7BB896]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t hairline">
              <p className="text-xs text-[#66635B]">
                Sabah özeti, ilaç saatleri ve akşam raporu Supabase Cron ile 15 dk&apos;da bir
                kontrol edilir.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sendingDailyReport}
                  onClick={async () => {
                    setSendingDailyReport(true);
                    const res = await sendDailyReportNow();
                    setSendingDailyReport(false);
                    setTelegramResult({
                      ok: res.ok,
                      text: res.ok
                        ? "Günlük rapor Telegram'a gönderildi!"
                        : res.error || 'Rapor gönderilemedi.',
                    });
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#F3F1EC] hover:border-[#7BB896]/45 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[#7BB896]" />
                  {sendingDailyReport ? 'Gönderiliyor...' : 'Günlük Rapor Gönder'}
                </button>
                <button
                  type="button"
                  disabled={testingTelegram}
                  onClick={handleTestTelegram}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-xs font-semibold hover:bg-[#ebb66f] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {testingTelegram ? 'Gönderiliyor...' : 'Test Mesajı Gönder'}
                </button>
              </div>
            </div>

            {telegramResult && (
              <div
                className={`flex items-center gap-2 text-xs px-3.5 py-2.5 rounded-xl border ${
                  telegramResult.ok
                    ? 'bg-[#7BB896]/12 border-[#7BB896]/25 text-[#7BB896]'
                    : 'bg-[#E07A68]/12 border-[#E07A68]/25 text-[#E07A68]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{telegramResult.text}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DATA & SUPABASE */}
      {tab === 'data' && (
        <div className="space-y-5">
          {/* Supabase Connection Card */}
          <div className="rounded-2xl bg-[#1A1A17] border hairline p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isSupabaseConfigured ? (
                  <Cloud
                    className={`w-5 h-5 ${
                      syncStatus === 'error' ? 'text-[#E07A68]' : 'text-[#7BB896]'
                    }`}
                  />
                ) : (
                  <Database className="w-5 h-5 text-[#E5A95C]" />
                )}
                <div>
                  <h2 className="text-sm font-semibold text-[#F3F1EC]">
                    {isSupabaseConfigured
                      ? 'Supabase Bulut Senkronizasyonu Aktif'
                      : 'Yerel Mod (Tarayıcı Hafızası)'}
                  </h2>
                  <p className="text-xs text-[#9C988E]">
                    {isSupabaseConfigured
                      ? `${user?.email ?? 'Bağlı hesap'}${
                          lastSyncedAt
                            ? ` · Son eşitleme: ${new Date(lastSyncedAt).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''
                        }`
                      : 'Şu an tüm veriler bu cihazda saklanıyor. Supabase bağladığında PC ve telefon otomatik senkron olur.'}
                  </p>
                </div>
              </div>

              {isSupabaseConfigured && (
                <button
                  type="button"
                  disabled={syncStatus === 'loading' || syncStatus === 'syncing'}
                  onClick={() => void syncNow()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#F3F1EC] hover:border-white/[0.16] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#7BB896] ${
                      syncStatus === 'loading' || syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  {syncStatus === 'loading' || syncStatus === 'syncing'
                    ? 'Eşitleniyor...'
                    : 'Şimdi Senkronize Et'}
                </button>
              )}
            </div>

            {syncError && (
              <p className="text-xs text-[#E07A68] bg-[#E07A68]/10 border border-[#E07A68]/20 rounded-xl px-3.5 py-2">
                Senkronizasyon hatası: {syncError}
              </p>
            )}

            {!isSupabaseConfigured && (
              <div className="rounded-xl bg-[#121210] border hairline p-3.5 text-xs text-[#9C988E] space-y-1.5">
                <p className="text-[#F3F1EC] font-medium">Supabase Bağlamak İçin:</p>
                <p>
                  1. Proje klasöründeki{' '}
                  <span className="font-mono text-[#E5A95C]">
                    supabase/migrations/001_initial_schema.sql
                  </span>{' '}
                  dosyasını Supabase SQL Editor&apos;de çalıştır.
                </p>
                <p>
                  2. <span className="font-mono text-[#E5A95C]">.env</span> dosyasına{' '}
                  <span className="font-mono text-[#F3F1EC]">VITE_SUPABASE_URL</span> ve{' '}
                  <span className="font-mono text-[#F3F1EC]">VITE_SUPABASE_ANON_KEY</span>{' '}
                  değerlerini ekle.
                </p>
              </div>
            )}
          </div>

          {/* Backup & Restore */}
          <div className="rounded-2xl bg-[#1A1A17] border hairline p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F3F1EC]">Yedekleme & Veri Yönetimi</h2>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#F3F1EC] hover:border-white/[0.16] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#E5A95C]" />
                JSON Yedek İndir
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#F3F1EC] hover:border-white/[0.16] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#7BB896]" />
                Yedekten Geri Yükle
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={resetToSeed}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#22221E] border hairline text-xs font-medium text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Örnek Verileri Yükle
              </button>
            </div>

            <div className="pt-3 border-t hairline flex items-center justify-between gap-3">
              <span className="text-xs text-[#66635B]">
                Kendi verilerinle sıfırdan başlamak için tüm kayıtları temizleyebilirsin.
              </span>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs text-[#E07A68] hover:underline shrink-0 cursor-pointer"
                >
                  Tüm Verileri Temizle
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-xs text-[#9C988E] cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearAllData();
                      setConfirmClear(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#E07A68] text-[#121210] text-xs font-semibold cursor-pointer"
                  >
                    Eminim, Sil
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Module Create / Edit Modal */}
      {modModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#1A1A17] border hairline rounded-t-2xl sm:rounded-2xl p-6 animate-modal max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-[#F3F1EC]">
                {editingMod ? 'Modülü Düzenle' : 'Yeni Modül Oluştur'}
              </h2>
              <button
                type="button"
                onClick={() => setModModalOpen(false)}
                className="text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModule} className="space-y-4">
              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Modül Adı</label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={modName}
                  onChange={(e) => setModName(e.target.value)}
                  placeholder="Örn: Su Takibi, Abonelikler, Alışveriş..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC] focus:outline-none focus:border-[#E5A95C]/50"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">
                  Açıklama <span className="text-[#66635B]">(opsiyonel)</span>
                </label>
                <input
                  type="text"
                  value={modDesc}
                  onChange={(e) => setModDesc(e.target.value)}
                  placeholder="Kısa açıklama..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121210] border hairline text-sm text-[#F3F1EC]"
                />
              </div>

              {!editingMod && (
                <div>
                  <label className="block text-xs text-[#9C988E] mb-1.5">Modül Şablonu</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'habit', title: 'Alışkanlık', sub: 'Günlük tik + 7 gün' },
                        { id: 'countdown', title: 'Tarih Sayacı', sub: 'Kalan gün takibi' },
                        { id: 'checklist', title: 'Liste', sub: 'Basit kontrol listesi' },
                      ] as const
                    ).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setModTemplate(tpl.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          modTemplate === tpl.id
                            ? 'bg-[#22221E] border-[#E5A95C]/45'
                            : 'bg-[#121210] border-white/[0.06]'
                        }`}
                      >
                        <div className="text-xs font-medium text-[#F3F1EC]">{tpl.title}</div>
                        <div className="text-[10px] text-[#9C988E] mt-0.5">{tpl.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">İkon</label>
                <IconPicker value={modIcon} onChange={setModIcon} />
              </div>

              <div>
                <label className="block text-xs text-[#9C988E] mb-1.5">Vurgu Rengi</label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(ACCENT_COLORS) as ModuleAccentColor[]).map((cKey) => {
                    const c = ACCENT_COLORS[cKey];
                    const active = modColor === cKey;
                    return (
                      <button
                        key={cKey}
                        type="button"
                        onClick={() => setModColor(cKey)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${
                          active
                            ? 'bg-[#22221E] border-white/[0.25] text-[#F3F1EC]'
                            : 'bg-[#121210] border-white/[0.06] text-[#9C988E]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${c.dotClass}`} />
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-[#9C988E] hover:text-[#F3F1EC] cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold hover:bg-[#ebb66f] cursor-pointer"
                >
                  {editingMod ? 'Güncelle' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
