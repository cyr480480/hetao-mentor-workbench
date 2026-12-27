import { create } from 'zustand';
import { getTodayIso } from '@/domain/date-utils';
import type {
  FollowUpActionType,
  FollowUpLog,
  ImportMappingProfile,
  KpiTargets,
  NavView,
  ParentTemperature,
  ProgramTrack,
  RenewalStatus,
  RiskTier,
  ScriptCategory,
  ScriptTemplate,
  ShiftId,
  SopTemplateItem,
  Student,
  Subject,
  TierRules,
  TroubleshootCard,
  WorkbenchData,
} from '@/domain/types';
import {
  createDefaultScripts,
  createDefaultSopTemplates,
  createDefaultTroubleshootCards,
  createNanjingDemoData,
} from '@/fixtures/nanjing-demo';
import { createWorstCaseData } from '@/fixtures/worst-case';
import { IndexedDbStorageAdapter } from '@/storage/indexeddb-adapter';
import type { StorageRepository } from '@/storage/repository';

export interface StudentFilterState {
  search: string;
  tier: RiskTier | 'all';
  track: ProgramTrack | 'all';
  subject: Subject | 'all';
  cohort: string;
  untouchedOnly: boolean;
  homeworkPendingOnly: boolean;
  renewalStatus: RenewalStatus | 'all';
}

export type DevDatasetMode = 'live' | 'worst-case' | 'empty';

const DEFAULT_FILTERS: StudentFilterState = {
  search: '',
  tier: 'all',
  track: 'all',
  subject: 'all',
  cohort: 'all',
  untouchedOnly: false,
  homeworkPendingOnly: false,
  renewalStatus: 'all',
};

const storage: StorageRepository = new IndexedDbStorageAdapter();

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  return 'light';
}

function applyThemeToDom(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    window.localStorage.setItem('hetao-mentor:theme', theme);
  } catch {
    // ignore
  }
}

interface WorkbenchStore {
  hydrated: boolean;
  todayIso: string;
  data: WorkbenchData;
  liveBackupForDev: WorkbenchData | null;
  devDatasetMode: DevDatasetMode;

  activeView: NavView;
  theme: 'light' | 'dark';
  privacyMasked: boolean;
  sidebarCollapsed: boolean;
  commandOpen: boolean;

  selectedStudentId: string | null;
  scriptTargetStudentId: string | null;
  scriptInitialCategory: ScriptCategory | '全部';
  studentFilters: StudentFilterState;
  previousImportBackup: Student[] | null;

  hydrate: () => Promise<void>;
  setActiveView: (view: NavView) => void;
  toggleTheme: () => void;
  togglePrivacyMask: () => void;
  toggleSidebar: () => void;
  setCommandOpen: (open: boolean) => void;

  setStudentFilters: (patch: Partial<StudentFilterState>) => void;
  resetStudentFilters: () => void;
  navigateToStudentsFilter: (patch: Partial<StudentFilterState>) => void;
  navigateToScriptsForStudent: (
    studentId: string | null,
    category?: ScriptCategory | '全部',
  ) => void;

  openStudentDrawer: (studentId: string) => void;
  closeStudentDrawer: () => void;
  setScriptTargetStudentId: (studentId: string | null) => void;
  setScriptInitialCategory: (category: ScriptCategory | '全部') => void;

  setActiveShift: (shift: ShiftId) => void;
  setCampCurrentDay: (day: number) => void;

  toggleSopTask: (taskId: string) => void;
  toggleSopTemplateEnabled: (templateId: string) => void;
  addSopItem: (templateId: string, item: Omit<SopTemplateItem, 'id'>) => void;
  deleteSopItem: (templateId: string, itemId: string) => void;

  addFollowUpLog: (input: {
    studentId: string;
    actionType: FollowUpActionType;
    summary: string;
    temperature: ParentTemperature;
    nextFollowUpDate: string | null;
    updateRenewalStatus?: RenewalStatus;
  }) => void;
  quickMarkTouched: (studentId: string, actionType: FollowUpActionType, summary: string) => void;
  updateStudent: (studentId: string, patch: Partial<Student>) => void;
  addStudent: (student: Omit<Student, 'id'>) => void;

  updateTierRules: (rules: TierRules) => void;
  updateKpiTargets: (targets: KpiTargets) => void;
  updateMentorProfile: (mentorName: string, cityLabel: string) => void;

  addScript: (script: Omit<ScriptTemplate, 'id' | 'usageCount'>) => void;
  updateScript: (id: string, patch: Partial<ScriptTemplate>) => void;
  deleteScript: (id: string) => void;
  togglePinScript: (id: string) => void;
  incrementScriptUsage: (id: string) => void;

  addTroubleshootCard: (card: Omit<TroubleshootCard, 'id' | 'usageCount'>) => void;
  updateTroubleshootCard: (id: string, patch: Partial<TroubleshootCard>) => void;
  deleteTroubleshootCard: (id: string) => void;
  incrementTroubleshootUsage: (id: string) => void;

  applyImportMerge: (
    mergedStudents: Student[],
    profile?: Omit<ImportMappingProfile, 'id' | 'updatedAt'>,
  ) => void;
  undoLastImport: () => boolean;

  restoreFromSnapshot: (snapshot: WorkbenchData) => void;
  markBackupDone: () => void;
  clearDemoData: () => void;
  reloadDemoData: () => void;

  setDevDatasetMode: (mode: DevDatasetMode) => void;
}

const initialToday = getTodayIso();

export const useWorkbenchStore = create<WorkbenchStore>((set, get) => {
  const persistIfLive = (nextData: WorkbenchData) => {
    if (get().devDatasetMode !== 'live') return;
    void storage.save(nextData);
  };

  const commitData = (updater: (prev: WorkbenchData) => WorkbenchData) => {
    set((state) => {
      const updated: WorkbenchData = {
        ...updater(state.data),
        updatedAt: new Date().toISOString(),
      };
      persistIfLive(updated);
      return { data: updated };
    });
  };

  return {
    hydrated: false,
    todayIso: initialToday,
    data: createNanjingDemoData(initialToday),
    liveBackupForDev: null,
    devDatasetMode: 'live',

    activeView: 'today',
    theme: getInitialTheme(),
    privacyMasked: false,
    sidebarCollapsed: false,
    commandOpen: false,

    selectedStudentId: null,
    scriptTargetStudentId: 'stu-01',
    scriptInitialCategory: '全部',
    studentFilters: { ...DEFAULT_FILTERS },
    previousImportBackup: null,

    hydrate: async () => {
      const saved = await storage.load();
      if (saved) {
        set({
          hydrated: true,
          data: saved,
          scriptTargetStudentId: saved.students[0]?.id ?? null,
        });
      } else {
        const demo = createNanjingDemoData(get().todayIso);
        await storage.save(demo);
        set({
          hydrated: true,
          data: demo,
          scriptTargetStudentId: demo.students[0]?.id ?? null,
        });
      }
    },

    setActiveView: (activeView) => set({ activeView }),

    toggleTheme: () =>
      set((state) => {
        const next = state.theme === 'dark' ? 'light' : 'dark';
        applyThemeToDom(next);
        return { theme: next };
      }),

    togglePrivacyMask: () => set((state) => ({ privacyMasked: !state.privacyMasked })),
    toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    setCommandOpen: (commandOpen) => set({ commandOpen }),

    setStudentFilters: (patch) =>
      set((state) => ({
        studentFilters: { ...state.studentFilters, ...patch },
      })),

    resetStudentFilters: () => set({ studentFilters: { ...DEFAULT_FILTERS } }),

    navigateToStudentsFilter: (patch) =>
      set({
        activeView: 'students',
        studentFilters: { ...DEFAULT_FILTERS, ...patch },
      }),

    navigateToScriptsForStudent: (studentId, category = '全部') =>
      set((state) => ({
        activeView: 'scripts',
        scriptTargetStudentId: studentId ?? state.scriptTargetStudentId,
        scriptInitialCategory: category,
        selectedStudentId: null,
      })),

    openStudentDrawer: (studentId) => set({ selectedStudentId: studentId }),
    closeStudentDrawer: () => set({ selectedStudentId: null }),
    setScriptTargetStudentId: (scriptTargetStudentId) => set({ scriptTargetStudentId }),
    setScriptInitialCategory: (scriptInitialCategory) => set({ scriptInitialCategory }),

    setActiveShift: (activeShift) =>
      commitData((prev) => ({
        ...prev,
        activeShift,
      })),

    setCampCurrentDay: (campCurrentDay) =>
      commitData((prev) => ({
        ...prev,
        campCurrentDay: Math.max(1, Math.min(5, campCurrentDay)),
      })),

    toggleSopTask: (taskId) => {
      const todayIso = get().todayIso;
      commitData((prev) => {
        const todayMap = { ...(prev.sopCompletionsByDate[todayIso] ?? {}) };
        if (todayMap[taskId]) {
          delete todayMap[taskId];
        } else {
          todayMap[taskId] = new Date().toISOString();
        }
        return {
          ...prev,
          sopCompletionsByDate: {
            ...prev.sopCompletionsByDate,
            [todayIso]: todayMap,
          },
        };
      });
    },

    toggleSopTemplateEnabled: (templateId) =>
      commitData((prev) => ({
        ...prev,
        sopTemplates: prev.sopTemplates.map((tpl) =>
          tpl.id === templateId ? { ...tpl, enabled: !tpl.enabled } : tpl,
        ),
      })),

    addSopItem: (templateId, item) =>
      commitData((prev) => ({
        ...prev,
        sopTemplates: prev.sopTemplates.map((tpl) =>
          tpl.id === templateId
            ? {
                ...tpl,
                items: [
                  ...tpl.items,
                  { ...item, id: `sop-custom-${Date.now()}` },
                ],
              }
            : tpl,
        ),
      })),

    deleteSopItem: (templateId, itemId) =>
      commitData((prev) => ({
        ...prev,
        sopTemplates: prev.sopTemplates.map((tpl) =>
          tpl.id === templateId
            ? { ...tpl, items: tpl.items.filter((i) => i.id !== itemId) }
            : tpl,
        ),
      })),

    addFollowUpLog: (input) => {
      const todayIso = get().todayIso;
      const newLog: FollowUpLog = {
        id: `log-${Date.now()}`,
        studentId: input.studentId,
        date: todayIso,
        createdAt: new Date().toISOString(),
        actionType: input.actionType,
        summary: input.summary.trim(),
        temperature: input.temperature,
        nextFollowUpDate: input.nextFollowUpDate,
      };

      commitData((prev) => {
        const students = prev.students.map((s) => {
          if (s.id !== input.studentId) return s;
          return {
            ...s,
            lastContactDate: todayIso,
            lastFeedbackDate:
              input.actionType === '学情反馈' ? todayIso : s.lastFeedbackDate,
            nextFollowUpDate:
              input.nextFollowUpDate !== undefined ? input.nextFollowUpDate : s.nextFollowUpDate,
            refundRisk: input.temperature === '退费风险' ? true : s.refundRisk,
            renewalStatus: input.updateRenewalStatus ?? s.renewalStatus,
          };
        });

        return {
          ...prev,
          students,
          followUpLogs: [newLog, ...prev.followUpLogs],
        };
      });
    },

    quickMarkTouched: (studentId, actionType, summary) => {
      get().addFollowUpLog({
        studentId,
        actionType,
        summary,
        temperature: '平稳',
        nextFollowUpDate: null,
      });
    },

    updateStudent: (studentId, patch) =>
      commitData((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, ...patch } : s)),
      })),

    addStudent: (student) =>
      commitData((prev) => ({
        ...prev,
        isDemoData: false,
        students: [{ ...student, id: `stu-${Date.now()}` }, ...prev.students],
      })),

    updateTierRules: (tierRules) =>
      commitData((prev) => ({
        ...prev,
        tierRules,
      })),

    updateKpiTargets: (kpiTargets) =>
      commitData((prev) => ({
        ...prev,
        kpiTargets,
      })),

    updateMentorProfile: (mentorName, cityLabel) =>
      commitData((prev) => ({
        ...prev,
        mentorName: mentorName.trim() || prev.mentorName,
        cityLabel: cityLabel.trim() || prev.cityLabel,
      })),

    addScript: (script) =>
      commitData((prev) => ({
        ...prev,
        scripts: [
          {
            ...script,
            id: `scr-custom-${Date.now()}`,
            usageCount: 0,
            isCustom: true,
          },
          ...prev.scripts,
        ],
      })),

    updateScript: (id, patch) =>
      commitData((prev) => ({
        ...prev,
        scripts: prev.scripts.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      })),

    deleteScript: (id) =>
      commitData((prev) => ({
        ...prev,
        scripts: prev.scripts.filter((s) => s.id !== id),
      })),

    togglePinScript: (id) =>
      commitData((prev) => ({
        ...prev,
        scripts: prev.scripts.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s)),
      })),

    incrementScriptUsage: (id) =>
      commitData((prev) => ({
        ...prev,
        scripts: prev.scripts.map((s) =>
          s.id === id ? { ...s, usageCount: s.usageCount + 1 } : s,
        ),
      })),

    addTroubleshootCard: (card) =>
      commitData((prev) => ({
        ...prev,
        troubleshootCards: [
          {
            ...card,
            id: `ts-custom-${Date.now()}`,
            usageCount: 0,
            isCustom: true,
          },
          ...prev.troubleshootCards,
        ],
      })),

    updateTroubleshootCard: (id, patch) =>
      commitData((prev) => ({
        ...prev,
        troubleshootCards: prev.troubleshootCards.map((c) =>
          c.id === id ? { ...c, ...patch } : c,
        ),
      })),

    deleteTroubleshootCard: (id) =>
      commitData((prev) => ({
        ...prev,
        troubleshootCards: prev.troubleshootCards.filter((c) => c.id !== id),
      })),

    incrementTroubleshootUsage: (id) =>
      commitData((prev) => ({
        ...prev,
        troubleshootCards: prev.troubleshootCards.map((c) =>
          c.id === id ? { ...c, usageCount: c.usageCount + 1 } : c,
        ),
      })),

    applyImportMerge: (mergedStudents, profile) => {
      const prevStudents = get().data.students;
      const todayIso = get().todayIso;
      set({ previousImportBackup: structuredClone(prevStudents) });
      commitData((prev) => {
        let importProfiles = prev.importProfiles;
        if (profile && profile.name.trim()) {
          const existingIdx = importProfiles.findIndex((p) => p.name === profile.name.trim());
          const item: ImportMappingProfile = {
            id: existingIdx >= 0 ? importProfiles[existingIdx].id : `prof-${Date.now()}`,
            name: profile.name.trim(),
            columnMap: profile.columnMap,
            updatedAt: todayIso,
          };
          importProfiles =
            existingIdx >= 0
              ? importProfiles.map((p, i) => (i === existingIdx ? item : p))
              : [item, ...importProfiles];
        }
        return {
          ...prev,
          isDemoData: false,
          students: mergedStudents,
          importProfiles,
        };
      });
    },

    undoLastImport: () => {
      const backup = get().previousImportBackup;
      if (!backup) return false;
      commitData((prev) => ({
        ...prev,
        students: backup,
      }));
      set({ previousImportBackup: null });
      return true;
    },

    restoreFromSnapshot: (snapshot) => {
      set({
        devDatasetMode: 'live',
        liveBackupForDev: null,
        selectedStudentId: null,
        scriptTargetStudentId: snapshot.students[0]?.id ?? null,
      });
      commitData(() => snapshot);
    },

    markBackupDone: () => {
      const todayIso = get().todayIso;
      commitData((prev) => ({
        ...prev,
        lastBackupAt: todayIso,
      }));
    },

    clearDemoData: () => {
      const todayIso = get().todayIso;
      set({ selectedStudentId: null, scriptTargetStudentId: null });
      commitData((prev) => ({
        ...prev,
        isDemoData: false,
        students: [],
        followUpLogs: [],
        sopCompletionsByDate: {},
        dailyHistory: [],
        sopTemplates:
          prev.sopTemplates.length > 0 ? prev.sopTemplates : createDefaultSopTemplates(),
        scripts: prev.scripts.length > 0 ? prev.scripts : createDefaultScripts(),
        troubleshootCards:
          prev.troubleshootCards.length > 0
            ? prev.troubleshootCards
            : createDefaultTroubleshootCards(),
        updatedAt: todayIso,
      }));
    },

    reloadDemoData: () => {
      const demo = createNanjingDemoData(get().todayIso);
      set({
        devDatasetMode: 'live',
        liveBackupForDev: null,
        selectedStudentId: null,
        scriptTargetStudentId: demo.students[0]?.id ?? null,
      });
      commitData(() => demo);
    },

    setDevDatasetMode: (mode) => {
      const state = get();
      if (mode === state.devDatasetMode) return;

      const liveSource = state.liveBackupForDev ?? state.data;

      if (mode === 'live') {
        set({
          devDatasetMode: 'live',
          data: liveSource,
          liveBackupForDev: null,
          selectedStudentId: null,
          scriptTargetStudentId: liveSource.students[0]?.id ?? null,
        });
        return;
      }

      if (mode === 'worst-case') {
        const worst = createWorstCaseData(state.todayIso);
        set({
          devDatasetMode: 'worst-case',
          liveBackupForDev: liveSource,
          data: worst,
          selectedStudentId: null,
          scriptTargetStudentId: worst.students[0]?.id ?? null,
        });
        return;
      }

      // empty
      const emptyData: WorkbenchData = {
        ...liveSource,
        isDemoData: false,
        students: [],
        followUpLogs: [],
      };
      set({
        devDatasetMode: 'empty',
        liveBackupForDev: liveSource,
        data: emptyData,
        selectedStudentId: null,
        scriptTargetStudentId: null,
      });
    },
  };
});
