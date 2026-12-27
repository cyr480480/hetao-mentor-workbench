import type { Student } from '@/domain/types';

export type FeedbackTone = '温暖鼓励' | '专业严谨' | '简洁高效';

export interface RenderedTemplate {
  rendered: string;
  missingVariables: string[];
}

export const FEEDBACK_HIGHLIGHT_PRESETS = [
  '独立拆解了逻辑步骤，动手调试很耐心',
  '课堂跟练专注度高，一遍通关核心任务',
  '举一反三能力强，主动给作品加了创意彩蛋',
  '遇到报错没有慌，跟着提示定位到了问题所在',
  '代码书写规范，变量命名和缩进非常整洁',
  '打卡很稳定，学习习惯比上一阶段进步明显',
] as const;

export const FEEDBACK_IMPROVEMENT_PRESETS = [
  '循环嵌套与条件边界还需要多做 1-2 道巩固题',
  '中英文标点切换偶尔容易漏看，写完代码建议先自查一遍',
  '做大作业前可以先花 1 分钟理清流程图再动手写代码',
  '本周提交节奏稍晚，建议固定每周两个晚间半小时打卡',
  '变量作用域和初始化习惯还可以再扎实一点',
] as const;

export function extractTemplateVariables(content: string): string[] {
  const matches = content.matchAll(/\{\{([^{}]+)\}\}/g);
  const vars = new Set<string>();
  for (const m of matches) {
    const key = m[1].trim();
    if (key) vars.add(key);
  }
  return [...vars];
}

export function buildStudentVariables(
  student: Student | null,
  mentorName = '课导老师',
): Record<string, string> {
  if (!student) {
    return {
      课导称呼: mentorName,
    };
  }
  return {
    学员昵称: student.nickname,
    家长称呼: student.parentTitle || `${student.nickname}家长`,
    脱敏标识: student.maskedId,
    科目: student.subject,
    班型: student.programTrack,
    班级: student.cohort,
    当前单元: student.currentUnit || '当前课程单元',
    完课率: `${student.completionRate}%`,
    剩余课时: String(student.remainingLessons),
    到期天数: student.daysUntilExpiry !== null ? String(student.daysUntilExpiry) : '近期',
    未登录天数: String(student.daysInactive),
    亮点: student.highlightDetail || '主动思考、积极尝试新思路',
    卡点: student.stuckDetail || '个别逻辑细节需要再巩固',
    课导称呼: mentorName,
  };
}

export function renderScriptTemplate(
  content: string,
  variables: Record<string, string>,
): RenderedTemplate {
  const missing = new Set<string>();
  const rendered = content.replace(/\{\{([^{}]+)\}\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const val = variables[key];
    if (val !== undefined && val.trim() !== '') {
      return val;
    }
    missing.add(key);
    return `【${key}】`;
  });

  return {
    rendered,
    missingVariables: [...missing],
  };
}

export interface ProgressFeedbackInput {
  student: Student | null;
  focusLevel: '非常专注' | '整体不错' | '偶有分心需提醒';
  highlights: string[];
  improvements: string[];
  tone: FeedbackTone;
  variantIndex: number;
  customNote?: string;
}

export function buildProgressFeedback(input: ProgressFeedbackInput): string {
  const nickname = input.student?.nickname ?? '宝贝';
  const parentTitle = input.student?.parentTitle ?? '家长';
  const subject = input.student?.subject ?? '编程';
  const unit = input.student?.currentUnit ?? '本阶段课程';
  const rate = input.student?.completionRate ?? 90;

  const highlightText =
    input.highlights.length > 0
      ? input.highlights.join('；')
      : '整体跟课节奏很稳，动手实践积极性不错';
  const improvementText =
    input.improvements.length > 0
      ? input.improvements.join('；')
      : '继续保持每周固定节奏打卡巩固即可';

  const noteLine = input.customNote?.trim() ? `\n补充说明：${input.customNote.trim()}` : '';
  const v = Math.abs(input.variantIndex) % 3;

  if (input.tone === '温暖鼓励') {
    const greetings = [
      `${parentTitle}您好呀！来给您同步一下${nickname}最近的${subject}学习小进展~`,
      `${parentTitle}晚上好！刚复盘完${nickname}在「${unit}」的表现，忍不住来夸一夸孩子：`,
      `${parentTitle}您好，给您汇报一份${nickname}近期的阶段学情小总结~`,
    ];
    const closings = [
      `家里可以顺口夸夸孩子这份坚持，有任何学习卡点随时微信戳我，我会一直陪着${nickname}稳步进阶！`,
      `这段时间能明显感觉到${nickname}越来越进入状态了，接下来咱们继续保持这个好节奏，有需要随时找我~`,
      `方便的话可以让${nickname}给您演示一下这周的小作品，孩子会特别有成就感！后续安排随时沟通。`,
    ];
    return [
      greetings[v],
      `📌 当前进度：${unit}（完课率 ${rate}%，课堂状态：${input.focusLevel}）`,
      `🌟 近期亮点：${highlightText}。`,
      `💡 下一步小建议：${improvementText}。`,
      noteLine ? noteLine.trim() : null,
      closings[v],
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (input.tone === '专业严谨') {
    const openings = [
      `${parentTitle}您好，向您反馈${nickname}在${subject}「${unit}」的阶段学情分析：`,
      `${parentTitle}您好，以下是${nickname}近期编程学习数据与实操评估：`,
      `${parentTitle}您好，整理了${nickname}本阶段${subject}课程的跟课与作业复盘：`,
    ];
    return [
      openings[v],
      `1. 学习完成度：当前推进至「${unit}」，综合完课率 ${rate}%，听课专注度评估为「${input.focusLevel}」。`,
      `2. 优势表现：${highlightText}。`,
      `3. 查漏补缺建议：${improvementText}。`,
      noteLine ? `4. ${noteLine.trim()}` : null,
      `后续我会在作业批改与晚间答疑中重点帮${nickname}盯紧薄弱点，如需探讨下阶段进阶规划，欢迎随时联系。`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 简洁高效
  const quickHeaders = [
    `${parentTitle}您好，同步${nickname}本周${subject}学情：`,
    `${parentTitle}您好，${nickname}「${unit}」简报如下：`,
    `${parentTitle}您好，${nickname}近期学习情况快速同步：`,
  ];
  return [
    quickHeaders[v],
    `• 进度：${unit}（完课 ${rate}% · ${input.focusLevel}）`,
    `• 亮点：${highlightText}`,
    `• 建议：${improvementText}`,
    noteLine ? `• ${noteLine.trim()}` : null,
    `有任何问题随时群里或私聊找我处理。`,
  ]
    .filter(Boolean)
    .join('\n');
}
