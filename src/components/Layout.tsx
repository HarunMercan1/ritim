import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Cloud,
  Database,
  LogOut,
  MoreHorizontal,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTurkishDate, getDayOfWeekIndex, getTodayKey } from '../lib/date';
import { getAccent } from '../lib/styles';
import { ModuleIcon } from './IconPicker';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    data,
    activeView,
    setActiveView,
    enabledModules,
    openQuickAdd,
    isSlotTaken,
    user,
    signOut,
    syncStatus,
  } = useApp();

  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const todayKey = getTodayKey();
  const todayDayIdx = getDayOfWeekIndex(todayKey);

  // Subtle pending counter for Bugün badge
  const pendingTodayCount = useMemo(() => {
    let count = 0;
    const medEnabled = enabledModules.some((m) => m.id === 'medications');
    const taskEnabled = enabledModules.some((m) => m.id === 'tasks');

    if (medEnabled) {
      for (const med of data.medications) {
        if (!med.active || !med.daysOfWeek.includes(todayDayIdx)) continue;
        for (const slot of med.slots) {
          if (!isSlotTaken(med.id, slot.id, todayKey)) count += 1;
        }
      }
    }

    if (taskEnabled) {
      count += data.tasks.filter(
        (t) => !t.completed && (t.dueDate === todayKey || t.priority === 'high')
      ).length;
    }

    return count;
  }, [data.medications, data.tasks, enabledModules, isSlotTaken, todayDayIdx, todayKey]);

  const currentViewTitle = useMemo(() => {
    if (activeView === 'today') return 'Bugün';
    if (activeView === 'calendar') return 'Takvim';
    if (activeView === 'settings') return 'Ayarlar & Modüller';
    return data.modules.find((m) => m.id === activeView)?.name ?? 'Ritim';
  }, [activeView, data.modules]);

  // Mobile bottom bar fits Bugün + Takvim + up to 2 modules + Ayarlar
  const primaryMobileModules = enabledModules.slice(0, 2);
  const overflowMobileModules = enabledModules.slice(2);

  const handleQuickAddContext = () => {
    if (activeView !== 'today' && activeView !== 'calendar' && activeView !== 'settings') {
      openQuickAdd(activeView);
    } else {
      openQuickAdd();
    }
  };

  return (
    <div className="min-h-dvh bg-[#121210] text-[#F3F1EC] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[244px] lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 bg-[#161613] border-r hairline px-3.5 py-6 justify-between z-30">
        <div>
          {/* Brand */}
          <div className="flex items-center justify-between px-2.5 mb-7">
            <button
              type="button"
              onClick={() => setActiveView('today')}
              className="flex items-center gap-2.5 group cursor-pointer"
            >
              <img src="./icon.svg" alt="Ritim" className="w-7 h-7 rounded-lg" />
              <span className="text-[16px] font-semibold tracking-tight text-[#F3F1EC] group-hover:text-[#E5A95C] transition-colors">
                Ritim
              </span>
            </button>
            <button
              type="button"
              onClick={handleQuickAddContext}
              title="Hızlı ekle (N)"
              className="w-7 h-7 rounded-lg bg-[#22221E] border hairline text-[#9C988E] hover:text-[#E5A95C] hover:border-[#E5A95C]/30 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveView('today')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[14px] transition-all cursor-pointer ${
                activeView === 'today'
                  ? 'bg-[#22221E] text-[#F3F1EC] font-medium'
                  : 'text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#1C1C18]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Sun
                  className={`w-4 h-4 ${
                    activeView === 'today' ? 'text-[#E5A95C]' : 'text-[#9C988E]'
                  }`}
                  strokeWidth={1.75}
                />
                Bugün
              </span>
              {pendingTodayCount > 0 && (
                <span className="font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md bg-[#E5A95C]/12 text-[#E5A95C]">
                  {pendingTodayCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('calendar')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[14px] transition-all cursor-pointer ${
                activeView === 'calendar'
                  ? 'bg-[#22221E] text-[#F3F1EC] font-medium'
                  : 'text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#1C1C18]'
              }`}
            >
              <CalendarDays
                className={`w-4 h-4 ${
                  activeView === 'calendar' ? 'text-[#E5A95C]' : 'text-[#9C988E]'
                }`}
                strokeWidth={1.75}
              />
              Takvim
            </button>

            <div className="pt-3 pb-1.5 px-3">
              <span className="text-[11px] uppercase tracking-[0.08em] text-[#66635B] font-medium">
                Modüller
              </span>
            </div>

            {enabledModules.map((mod) => {
              const isActive = activeView === mod.id;
              const accent = getAccent(mod.color);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveView(mod.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[14px] transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#22221E] text-[#F3F1EC] font-medium'
                      : 'text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#1C1C18]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span className={isActive ? accent.textClass : 'text-[#9C988E]'}>
                      <ModuleIcon name={mod.icon} className="w-4 h-4" />
                    </span>
                    <span className="truncate">{mod.name}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="my-4 border-t hairline" />

          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[14px] transition-all cursor-pointer ${
              activeView === 'settings'
                ? 'bg-[#22221E] text-[#F3F1EC] font-medium'
                : 'text-[#9C988E] hover:text-[#F3F1EC] hover:bg-[#1C1C18]'
            }`}
          >
            <Settings
              className={`w-4 h-4 ${
                activeView === 'settings' ? 'text-[#E5A95C]' : 'text-[#9C988E]'
              }`}
              strokeWidth={1.75}
            />
            Ayarlar & Modüller
          </button>
        </div>

        {/* Bottom Status Pill */}
        <div className="px-2 space-y-2">
          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#1A1A17] border hairline text-xs text-[#9C988E] hover:border-white/[0.14] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {syncStatus === 'local' ? (
                <Database className="w-3.5 h-3.5 text-[#E5A95C]" />
              ) : (
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    syncStatus === 'error'
                      ? 'text-[#E07A68]'
                      : syncStatus === 'synced'
                      ? 'text-[#7BB896]'
                      : 'text-[#E5A95C]'
                  }`}
                />
              )}
              <span>
                {syncStatus === 'local'
                  ? 'Yerel Mod'
                  : syncStatus === 'error'
                  ? 'Senkron Hatası'
                  : syncStatus === 'loading' || syncStatus === 'syncing'
                  ? 'Senkronize ediliyor...'
                  : 'Supabase Bağlı'}
              </span>
            </span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                syncStatus === 'local'
                  ? 'bg-[#E5A95C]'
                  : syncStatus === 'error'
                  ? 'bg-[#E07A68]'
                  : syncStatus === 'loading' || syncStatus === 'syncing'
                  ? 'bg-[#E5A95C] animate-pulse'
                  : 'bg-[#7BB896]'
              }`}
            />
          </button>

          {user && (
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#66635B] hover:text-[#E07A68] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Çıkış yap
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#121210]/90 backdrop-blur-md border-b hairline px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="./icon.svg" alt="Ritim" className="w-6 h-6 rounded-md shrink-0" />
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-[#F3F1EC] truncate">{currentViewTitle}</h1>
            <p className="text-[11px] text-[#9C988E] truncate">{formatTurkishDate()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {overflowMobileModules.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileMoreOpen(true)}
              className="w-8 h-8 rounded-full bg-[#1A1A17] border hairline flex items-center justify-center text-[#9C988E]"
              aria-label="Diğer modüller"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleQuickAddContext}
            className="w-8 h-8 rounded-full bg-[#E5A95C] text-[#121210] flex items-center justify-center shadow-sm active:scale-95 transition-transform"
            aria-label="Hızlı ekle"
          >
            <Plus className="w-4 h-4" strokeWidth={2.25} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-[244px] pb-24 lg:pb-12">
        <div className="max-w-[840px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#161613]/92 backdrop-blur-md border-t hairline pb-safe">
        <div className="flex items-center justify-around px-1 pt-1.5 pb-1">
          <button
            type="button"
            onClick={() => setActiveView('today')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] transition-colors ${
              activeView === 'today' ? 'text-[#E5A95C] font-medium' : 'text-[#9C988E]'
            }`}
          >
            <Sun className="w-4 h-4" strokeWidth={1.85} />
            <span>Bugün</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('calendar')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] transition-colors ${
              activeView === 'calendar' ? 'text-[#E5A95C] font-medium' : 'text-[#9C988E]'
            }`}
          >
            <CalendarDays className="w-4 h-4" strokeWidth={1.85} />
            <span>Takvim</span>
          </button>

          {primaryMobileModules.map((mod) => {
            const isActive = activeView === mod.id;
            const accent = getAccent(mod.color);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveView(mod.id)}
                className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] transition-colors max-w-[76px] ${
                  isActive ? `${accent.textClass} font-medium` : 'text-[#9C988E]'
                }`}
              >
                <ModuleIcon name={mod.icon} className="w-4 h-4" />
                <span className="truncate w-full text-center">{mod.name}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] transition-colors ${
              activeView === 'settings' ? 'text-[#E5A95C] font-medium' : 'text-[#9C988E]'
            }`}
          >
            <Settings className="w-4 h-4" strokeWidth={1.85} />
            <span>Ayarlar</span>
          </button>
        </div>
      </nav>

      {/* Mobile Overflow Modules Sheet */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-[#1A1A17] border-t hairline rounded-t-2xl p-5 pb-8 animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#F3F1EC]">Tüm Modüller</h2>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="text-[#9C988E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {enabledModules.map((mod) => {
                const accent = getAccent(mod.color);
                const isActive = activeView === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      setActiveView(mod.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm transition-colors ${
                      isActive
                        ? 'bg-[#22221E] border-[#E5A95C]/35 text-[#F3F1EC]'
                        : 'bg-[#121210] border-white/[0.06] text-[#9C988E]'
                    }`}
                  >
                    <span className={accent.textClass}>
                      <ModuleIcon name={mod.icon} className="w-4 h-4" />
                    </span>
                    <span className="truncate">{mod.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
