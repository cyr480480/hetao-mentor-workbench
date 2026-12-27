import type {
  DailySopTask,
  ShiftConfig,
  ShiftId,
  SopPhase,
  SopTemplate,
} from '@/domain/types';

export const SHIFT_CONFIGS: Record<ShiftId, ShiftConfig> = {
  'regular-13-21': {
    id: 'regular-13-21',
    label: '南京常规错峰班（13:00 - 21:00）',
    shortLabel: '常规班 13:00–21:00',
    startHour: 13,
    startMinute: 0,
    endHour: 21,
    endMinute: 0,
    closureHour: 20,
    closureMinute: 30,
    phases: [
      {
        phase: '班前复盘',
        startMinutes: 13 * 60,
        endMinutes: 15 * 60,
        tip: '核对昨日完课与作业数据，锁定红灯高危及续费窗口名单',
      },
      {
        phase: '社群运营',
        startMinutes: 15 * 60,
        endMinutes: 17 * 60 + 30,
        tip: '群内预告、优秀作品晒单、装机排障与体验营节奏推进',
      },
      {
        phase: '晚高峰答疑',
        startMinutes: 17 * 60 + 30,
        endMinutes: 20 * 60,
        tip: '放学高峰实时排错、集中批改作业与正向语音鼓励',
      },
      {
        phase: '家长沟通',
        startMinutes: 19 * 60,
        endMinutes: 20 * 60 + 30,
        tip: '家长下班黄金时段电访、阶段学情反馈与续费/转化推进',
      },
      {
        phase: '日清收尾',
        startMinutes: 20 * 60 + 30,
        endMinutes: 21 * 60,
        tip: '最后一轮催学、核对红灯触达清零并生成飞书工作日报',
      },
    ],
  },
  'late-14-22': {
    id: 'late-14-22',
    label: '南京晚高峰班（14:00 - 22:00）',
    shortLabel: '晚班 14:00–22:00',
    startHour: 14,
    startMinute: 0,
    endHour: 22,
    endMinute: 0,
    closureHour: 21,
    closureMinute: 30,
    phases: [
      {
        phase: '班前复盘',
        startMinutes: 14 * 60,
        endMinutes: 15 * 60 + 30,
        tip: '导入最新学情表，筛出沉睡与未交作业名单',
      },
      {
        phase: '社群运营',
        startMinutes: 15 * 60 + 30,
        endMinutes: 18 * 60,
        tip: '预热当日关卡亮点，预约晚间电访窗口',
      },
      {
        phase: '晚高峰答疑',
        startMinutes: 18 * 60,
        endMinutes: 21 * 60,
        tip: '高频响应代码报错与大作业批改点评',
      },
      {
        phase: '家长沟通',
        startMinutes: 19 * 60 + 30,
        endMinutes: 21 * 60 + 30,
        tip: '晚间家长电访冲刺转化/续费与退费异议安抚',
      },
      {
        phase: '日清收尾',
        startMinutes: 21 * 60 + 30,
        endMinutes: 22 * 60,
        tip: '完成当日消息日清与飞书日报提交',
      },
    ],
  },
  'weekend-peak': {
    id: 'weekend-peak',
    label: '周末作业答疑高峰班（09:30 - 20:30）',
    shortLabel: '周末高峰 09:30–20:30',
    startHour: 9,
    startMinute: 30,
    endHour: 20,
    endMinute: 30,
    closureHour: 20,
    closureMinute: 0,
    phases: [
      {
        phase: '班前复盘',
        startMinutes: 9 * 60 + 30,
        endMinutes: 11 * 60,
        tip: '早间盘点本周未完课学员，发起第一轮周末打卡提醒',
      },
      {
        phase: '社群运营',
        startMinutes: 11 * 60,
        endMinutes: 14 * 60,
        tip: '晒出上午已完成作品，带动班级周末闯关氛围',
      },
      {
        phase: '晚高峰答疑',
        startMinutes: 14 * 60,
        endMinutes: 18 * 60 + 30,
        tip: '周末全天高密度代码答疑与作业集中批改',
      },
      {
        phase: '家长沟通',
        startMinutes: 16 * 60,
        endMinutes: 20 * 60,
        tip: '周末家长在家黄金窗口：深度学情电话与续费闭环',
      },
      {
        phase: '日清收尾',
        startMinutes: 20 * 60,
        endMinutes: 20 * 60 + 30,
        tip: '收口周完课率，汇总周末转化与次周重点名单',
      },
    ],
  },
};

export interface ShiftRuntimeStatus {
  shift: ShiftConfig;
  currentPhase: SopPhase;
  phaseTip: string;
  minutesToClosure: number;
  isBeforeShift: boolean;
  isAfterShift: boolean;
  progressPercent: number;
}

export function getShiftRuntimeStatus(
  shiftId: ShiftId,
  now: Date = new Date(),
): ShiftRuntimeStatus {
  const shift = SHIFT_CONFIGS[shiftId];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = shift.startHour * 60 + shift.startMinute;
  const endMinutes = shift.endHour * 60 + shift.endMinute;
  const closureMinutes = shift.closureHour * 60 + shift.closureMinute;

  const isBeforeShift = nowMinutes < startMinutes;
  const isAfterShift = nowMinutes >= endMinutes;

  const matched =
    shift.phases.find((p) => nowMinutes >= p.startMinutes && nowMinutes < p.endMinutes) ??
    (isBeforeShift ? shift.phases[0] : shift.phases[shift.phases.length - 1]);

  const progressPercent = isBeforeShift
    ? 0
    : isAfterShift
      ? 100
      : Math.round(((nowMinutes - startMinutes) / (endMinutes - startMinutes)) * 100);

  return {
    shift,
    currentPhase: matched.phase,
    phaseTip: isBeforeShift
      ? `距开班还有 ${startMinutes - nowMinutes} 分钟 · 可先快速预览今日红灯名单`
      : isAfterShift
        ? '已过下班时间 · 记得确认日清并导出一份本地备份哦'
        : matched.tip,
    minutesToClosure: Math.max(0, closureMinutes - nowMinutes),
    isBeforeShift,
    isAfterShift,
    progressPercent,
  };
}

export function buildDailySop(
  templates: SopTemplate[],
  completionsForDate: Record<string, string> | undefined,
  campCurrentDay: number,
): DailySopTask[] {
  const completionMap = completionsForDate ?? {};
  const tasks: DailySopTask[] = [];

  for (const tpl of templates) {
    if (!tpl.enabled) continue;
    for (const item of tpl.items) {
      if (item.campDayOnly !== undefined && item.campDayOnly !== campCurrentDay) {
        continue;
      }
      const completedAt = completionMap[item.id] ?? null;
      tasks.push({
        ...item,
        templateId: tpl.id,
        templateName: tpl.name,
        category: tpl.category,
        completed: Boolean(completedAt),
        completedAt,
      });
    }
  }

  return tasks.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
}

export function formatMinutesCountdown(minutes: number): string {
  if (minutes <= 0) return '已到日清窗口';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} 分钟`;
  return `${h} 小时 ${m} 分钟`;
}
