export type ProgramTrack = '体验营' | '正价班';

export type Subject = '图形化' | 'Python' | 'C++';

export type TroubleshootSubject = Subject | '客户端环境';

export type RiskTier = 'red' | 'yellow' | 'green' | 'gray';

export type RenewalStatus =
  | '未到期'
  | '待沟通'
  | '高意向'
  | '犹豫异议'
  | '已续费'
  | '已转化'
  | '已放弃';

export type FollowUpActionType =
  | '企微私聊'
  | '电访'
  | '作业点评'
  | '群内互动'
  | '异议安抚'
  | '学情反馈';

export type ParentTemperature = '高意向' | '平稳' | '犹豫' | '退费风险';

export type ShiftId = 'regular-13-21' | 'late-14-22' | 'weekend-peak';

export type SopPhase =
  | '班前复盘'
  | '社群运营'
  | '晚高峰答疑'
  | '家长沟通'
  | '日清收尾';

export type SopCategory = '正价班日常' | '体验营节奏' | '续费冲刺' | '周末高峰';

export type ScriptCategory =
  | '体验营破冰'
  | '装机引导'
  | '催课催作业'
  | '作业夸奖点评'
  | '阶段学情反馈'
  | '续费促单'
  | '异议退费安抚'
  | '社群活动激活';

export type NavView =
  | 'today'
  | 'students'
  | 'scripts'
  | 'troubleshoot'
  | 'reports'
  | 'data';

export interface Student {
  id: string;
  /** 脱敏标识（如 HT-8421），替代真实手机号 */
  maskedId: string;
  /** 学员昵称/花名 */
  nickname: string;
  /** 家长称呼（如 宇妈妈） */
  parentTitle: string;
  /** 家长沟通偏好标签 */
  parentStyleTags: string[];
  programTrack: ProgramTrack;
  subject: Subject;
  /** 班级或营期名称 */
  cohort: string;
  /** 当前学习单元 */
  currentUnit: string;
  /** 完课率 0-100 */
  completionRate: number;
  /** 剩余课时 */
  remainingLessons: number;
  /** 距离课程到期天数（体验营可为 null） */
  daysUntilExpiry: number | null;
  /** 体验营当前第几天（1-5，正价班为 null） */
  campDay: number | null;
  /** 连续未登录天数 */
  daysInactive: number;
  /** 昨日/本周未交作业 */
  homeworkPending: boolean;
  /** AI 关卡卡壳 */
  levelStuck: boolean;
  /** 卡点简述 */
  stuckDetail: string;
  /** 近期亮点 */
  highlightDetail: string;
  /** 退费风险预警 */
  refundRisk: boolean;
  renewalStatus: RenewalStatus;
  /** 预约回访日期 YYYY-MM-DD */
  nextFollowUpDate: string | null;
  /** 上次有效触达日期 YYYY-MM-DD */
  lastContactDate: string | null;
  /** 上次发送学情反馈日期 YYYY-MM-DD */
  lastFeedbackDate: string | null;
  /** 课导手动锁定灯级 */
  manualTierOverride: RiskTier | null;
  /** 挂起暂缓至 YYYY-MM-DD */
  snoozeUntil: string | null;
  /** 休学/已退费/已结营 */
  archived: boolean;
  /** 本地备注（导入表格时绝不覆盖） */
  notes: string;
}

export interface TierRules {
  /** 距到期 <= N 天触发红灯 */
  renewalExpiryDaysThreshold: number;
  /** 剩余课时 <= N 节触发红灯 */
  remainingLessonsThreshold: number;
  /** 连续未登录 >= N 天触发红灯 */
  inactiveDaysThreshold: number;
  /** 体验营第 N 天起未完课触发红灯 */
  campCriticalDayThreshold: number;
  /** 超过 N 天未发学情反馈触发黄灯 */
  feedbackOverdueDays: number;
}

export interface RiskEvaluation {
  tier: RiskTier;
  /** 优先级分值，越高越靠前 */
  urgencyScore: number;
  /** 触发原因列表（如“续费倒计时 5 天”“连续 4 天未登录”） */
  reasons: string[];
  /** 是否由手动锁定决定 */
  isManualOverride: boolean;
  /** 是否处于挂起暂缓期 */
  isSnoozed: boolean;
  /** 是否具备口碑晒单/转介绍潜力 */
  referralCandidate: boolean;
}

export interface FollowUpLog {
  id: string;
  studentId: string;
  /** 记录归属日期 YYYY-MM-DD */
  date: string;
  createdAt: string;
  actionType: FollowUpActionType;
  summary: string;
  temperature: ParentTemperature;
  nextFollowUpDate: string | null;
}

export interface SopActionLink {
  type: 'students-filter' | 'scripts' | 'troubleshoot' | 'reports';
  label: string;
  filterTier?: RiskTier;
  filterTrack?: ProgramTrack;
  filterHomeworkPending?: boolean;
  scriptCategory?: ScriptCategory;
}

export interface SopTemplateItem {
  id: string;
  timeSlot: string;
  phase: SopPhase;
  title: string;
  detail: string;
  /** 仅体验营特定 Day 生效；为空表示每天生效 */
  campDayOnly?: number;
  actionLink?: SopActionLink;
}

export interface SopTemplate {
  id: string;
  name: string;
  category: SopCategory;
  description: string;
  enabled: boolean;
  items: SopTemplateItem[];
}

export interface DailySopTask extends SopTemplateItem {
  templateId: string;
  templateName: string;
  category: SopCategory;
  completed: boolean;
  completedAt: string | null;
}

export interface ScriptTemplate {
  id: string;
  title: string;
  category: ScriptCategory;
  tags: string[];
  content: string;
  pinned: boolean;
  usageCount: number;
  isCustom?: boolean;
}

export interface TroubleshootCard {
  id: string;
  subject: TroubleshootSubject;
  title: string;
  keywords: string[];
  symptom: string;
  teacherChecklist: string[];
  parentReply: string;
  usageCount: number;
  isCustom?: boolean;
}

export interface KpiTargets {
  monthlyRenewalTarget: number;
  monthlyConversionTarget: number;
  completionRateTarget: number;
  homeworkRateTarget: number;
  dailyTouchTarget: number;
}

export type ImportTargetField =
  | 'ignore'
  | 'maskedId'
  | 'nickname'
  | 'parentTitle'
  | 'programTrack'
  | 'subject'
  | 'cohort'
  | 'currentUnit'
  | 'completionRate'
  | 'remainingLessons'
  | 'daysUntilExpiry'
  | 'campDay'
  | 'daysInactive'
  | 'homeworkPending'
  | 'levelStuck'
  | 'stuckDetail'
  | 'highlightDetail'
  | 'refundRisk'
  | 'renewalStatus'
  | 'phoneToMask';

export interface ImportMappingProfile {
  id: string;
  name: string;
  columnMap: Record<string, ImportTargetField>;
  updatedAt: string;
}

export interface DailyMetricRecord {
  date: string;
  touchedCount: number;
  redResolvedCount: number;
  sopCompletionRate: number;
}

export interface WorkbenchData {
  schemaVersion: 1;
  isDemoData: boolean;
  mentorName: string;
  cityLabel: string;
  activeShift: ShiftId;
  campCurrentDay: number;
  tierRules: TierRules;
  kpiTargets: KpiTargets;
  students: Student[];
  followUpLogs: FollowUpLog[];
  sopTemplates: SopTemplate[];
  /** key: YYYY-MM-DD, value: Record<taskId, completedAt ISO> */
  sopCompletionsByDate: Record<string, Record<string, string>>;
  scripts: ScriptTemplate[];
  troubleshootCards: TroubleshootCard[];
  importProfiles: ImportMappingProfile[];
  dailyHistory: DailyMetricRecord[];
  lastBackupAt: string | null;
  updatedAt: string;
}

export interface ShiftConfig {
  id: ShiftId;
  label: string;
  shortLabel: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  closureHour: number;
  closureMinute: number;
  phases: Array<{
    phase: SopPhase;
    startMinutes: number;
    endMinutes: number;
    tip: string;
  }>;
}
