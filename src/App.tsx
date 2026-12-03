import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { isSupabaseConfigured } from './lib/supabase';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { QuickAddModal } from './components/QuickAddModal';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TodayView } from './views/TodayView';
import { CalendarView } from './views/CalendarView';
import { MedicationsView } from './views/MedicationsView';
import { DeadlinesView } from './views/DeadlinesView';
import { TasksView } from './views/TasksView';
import { NotesView } from './views/NotesView';
import { CustomModuleView } from './views/CustomModuleView';
import { SettingsView } from './views/SettingsView';

const AppShell: React.FC = () => {
  const { activeView, data, user, authLoading } = useApp();

  if (isSupabaseConfigured && authLoading) {
    return (
      <div className="min-h-dvh bg-[#121210] flex items-center justify-center text-sm text-[#9C988E]">
        Yükleniyor...
      </div>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <AuthScreen />;
  }

  const renderView = () => {
    if (activeView === 'today') return <TodayView />;
    if (activeView === 'calendar') return <CalendarView />;
    if (activeView === 'medications') return <MedicationsView />;
    if (activeView === 'deadlines') return <DeadlinesView />;
    if (activeView === 'tasks') return <TasksView />;
    if (activeView === 'notes') return <NotesView />;
    if (activeView === 'settings') return <SettingsView />;

    const customMod = data.modules.find((m) => m.id === activeView && m.isCustom);
    if (customMod) return <CustomModuleView module={customMod} />;

    return <TodayView />;
  };

  return (
    <>
      <Layout>{renderView()}</Layout>
      <QuickAddModal />
      <ToastContainer />
      <ConfirmDialog />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
