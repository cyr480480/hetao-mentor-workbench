import { useEffect } from 'react';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/AppShell';
import { CommandPalette } from '@/components/CommandPalette';
import { StudentDetailDrawer } from '@/components/StudentDetailDrawer';
import { DataCenterView } from '@/features/data/DataCenterView';
import { ReportsView } from '@/features/reports/ReportsView';
import { ScriptsView } from '@/features/scripts/ScriptsView';
import { StudentsView } from '@/features/students/StudentsView';
import { TodayView } from '@/features/today/TodayView';
import { TroubleshootView } from '@/features/troubleshoot/TroubleshootView';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function App() {
  const activeView = useWorkbenchStore((s) => s.activeView);
  const theme = useWorkbenchStore((s) => s.theme);
  const hydrate = useWorkbenchStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <>
      <AppShell>
        {activeView === 'today' && <TodayView />}
        {activeView === 'students' && <StudentsView />}
        {activeView === 'scripts' && <ScriptsView />}
        {activeView === 'troubleshoot' && <TroubleshootView />}
        {activeView === 'reports' && <ReportsView />}
        {activeView === 'data' && <DataCenterView />}
      </AppShell>

      <StudentDetailDrawer />
      <CommandPalette />
      <Toaster position="bottom-right" richColors theme={theme} />
    </>
  );
}

export default App;
