import type {
  ImportTargetField,
  ProgramTrack,
  RenewalStatus,
  Student,
  Subject,
} from '@/domain/types';

export interface ParsedTableData {
  headers: string[];
  rows: Record<string, string>[];
}

export interface ImportMergePlan {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  maskedPhoneCount: number;
  warnings: string[];
  mergedStudents: Student[];
}

const PHONE_REGEX = /(?<!\d)(1[3-9]\d{9})(?!\d)/g;

export function maskPhoneValue(raw: string): { masked: string; didMask: boolean } {
  let didMask = false;
  const masked = raw.replace(PHONE_REGEX, (phone) => {
    didMask = true;
    return `尾号${phone.slice(-4)}`;
  });
  return { masked, didMask };
}

export function extractMaskedIdFromPhone(raw: string): { maskedId: string; didMask: boolean } {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 11 && /^1[3-9]\d{9}$/.test(digits.slice(-11))) {
    return { maskedId: `HT-${digits.slice(-4)}`, didMask: true };
  }
  const { masked, didMask } = maskPhoneValue(raw);
  return { maskedId: masked, didMask };
}

export function parseCsvText(rawText: string): ParsedTableData {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return { headers: [], rows: [] };

  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const delimiter = firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';

  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    matrix.push(row);
  }

  if (matrix.length === 0) return { headers: [], rows: [] };

  const headers = matrix[0].map((h, idx) => h || `未命名列${idx + 1}`);
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const line = matrix[r];
    if (line.every((c) => !c.trim())) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (line[idx] ?? '').trim();
    });
    rows.push(obj);
  }

  return { headers, rows };
}

export function inferColumnMapping(headers: string[]): Record<string, ImportTargetField> {
  const map: Record<string, ImportTargetField> = {};

  for (const h of headers) {
    const key = h.trim().toLowerCase();
    if (/手机|电话|mobile|phone|联系方式/.test(key)) {
      map[h] = 'phoneToMask';
    } else if (/学号|编号|脱敏|student.?id|uid/.test(key)) {
      map[h] = 'maskedId';
    } else if (/学员|孩子|姓名|昵称|花名|name/.test(key) && !/家长|班/.test(key)) {
      map[h] = 'nickname';
    } else if (/家长|称呼|微信备注|监护人/.test(key)) {
      map[h] = 'parentTitle';
    } else if (/班型|业务线|课程类型|track/.test(key)) {
      map[h] = 'programTrack';
    } else if (/科目|语言|方向|subject/.test(key)) {
      map[h] = 'subject';
    } else if (/班级|营期|期次|cohort/.test(key)) {
      map[h] = 'cohort';
    } else if (/单元|进度|章节|关卡名|unit/.test(key)) {
      map[h] = 'currentUnit';
    } else if (/完课率|完成率|进度%/.test(key)) {
      map[h] = 'completionRate';
    } else if (/剩余课时|余课|课时/.test(key)) {
      map[h] = 'remainingLessons';
    } else if (/到期|倒计时/.test(key)) {
      map[h] = 'daysUntilExpiry';
    } else if (/第几天|营期天数|camp.?day/.test(key)) {
      map[h] = 'campDay';
    } else if (/未登录|沉睡|活跃间隔/.test(key)) {
      map[h] = 'daysInactive';
    } else if (/作业|未交/.test(key)) {
      map[h] = 'homeworkPending';
    } else if (/卡关|卡壳|报错/.test(key) && !/详情|说明/.test(key)) {
      map[h] = 'levelStuck';
    } else if (/卡点|报错说明|薄弱/.test(key)) {
      map[h] = 'stuckDetail';
    } else if (/亮点|优势/.test(key)) {
      map[h] = 'highlightDetail';
    } else if (/退费|客诉/.test(key)) {
      map[h] = 'refundRisk';
    } else if (/续费|转化|意向状态/.test(key)) {
      map[h] = 'renewalStatus';
    } else {
      map[h] = 'ignore';
    }
  }

  return map;
}

function parseBool(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  return ['是', 'true', '1', '有', '未交', '待交', '卡壳', '卡关', '预警', 'yes', 'y'].includes(v);
}

function parseNumber(raw: string, fallback: number): number {
  const cleaned = raw.replace(/[%，%,天节次\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeTrack(raw: string): ProgramTrack {
  return /体验|引流|短期|营/.test(raw) ? '体验营' : '正价班';
}

function normalizeSubject(raw: string): Subject {
  const v = raw.toLowerCase();
  if (v.includes('c++') || v.includes('cpp')) return 'C++';
  if (v.includes('python') || v.includes('py')) return 'Python';
  return '图形化';
}

function normalizeRenewalStatus(raw: string): RenewalStatus {
  if (/已续费/.test(raw)) return '已续费';
  if (/已转化/.test(raw)) return '已转化';
  if (/高意向/.test(raw)) return '高意向';
  if (/犹豫|异议/.test(raw)) return '犹豫异议';
  if (/放弃|不续/.test(raw)) return '已放弃';
  if (/待沟通|跟进中/.test(raw)) return '待沟通';
  return '未到期';
}

/**
 * 增量合并核心不变量：
 * 1. 自动清洗并脱敏任何完整 11 位手机号，绝不将明文手机号写入本地学员对象；
 * 2. 若匹配到已有学员（按 maskedId 或 nickname+cohort），仅更新客观学情数据，
 *    完整保留课导本地手写的 notes、parentStyleTags、manualTierOverride、snoozeUntil、
 *    nextFollowUpDate、lastContactDate、lastFeedbackDate。
 */
export function planImportMerge(
  rows: Record<string, unknown>[],
  columnMap: Record<string, ImportTargetField>,
  existingStudents: Student[],
): ImportMergePlan {
  const merged = existingStudents.map((s) => ({ ...s }));
  const byMaskedId = new Map<string, number>();
  const byNameCohort = new Map<string, number>();

  merged.forEach((s, idx) => {
    byMaskedId.set(s.maskedId.trim().toLowerCase(), idx);
    byNameCohort.set(`${s.nickname.trim()}::${s.cohort.trim()}`.toLowerCase(), idx);
  });

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let maskedPhoneCount = 0;
  const warnings: string[] = [];

  rows.forEach((rawRow, rowIdx) => {
    const extracted: Partial<Record<ImportTargetField, string>> = {};

    for (const [col, target] of Object.entries(columnMap)) {
      if (target === 'ignore') continue;
      const val = rawRow[col];
      if (val === undefined || val === null) continue;
      const str = String(val).trim();
      if (!str) continue;

      if (target === 'phoneToMask') {
        const res = extractMaskedIdFromPhone(str);
        if (res.didMask) maskedPhoneCount += 1;
        if (!extracted.maskedId) {
          extracted.maskedId = res.maskedId;
        }
        continue;
      }

      const maskedRes = maskPhoneValue(str);
      if (maskedRes.didMask) maskedPhoneCount += 1;
      extracted[target] = maskedRes.masked;
    }

    const nickname = extracted.nickname?.trim();
    const maskedId = extracted.maskedId?.trim();

    if (!nickname && !maskedId) {
      skippedCount += 1;
      if (warnings.length < 5) {
        warnings.push(`第 ${rowIdx + 2} 行缺少学员昵称与脱敏标识，已跳过`);
      }
      return;
    }

    const finalNickname = nickname || maskedId || `学员${rowIdx + 1}`;
    const finalCohort = extracted.cohort || '未分班';
    const finalMaskedId =
      maskedId || `NJ-${String(1000 + merged.length + rowIdx).slice(-4)}`;

    let existingIdx: number | undefined;
    if (maskedId) {
      existingIdx = byMaskedId.get(maskedId.toLowerCase());
    }
    if (existingIdx === undefined && nickname) {
      existingIdx = byNameCohort.get(`${finalNickname}::${finalCohort}`.toLowerCase());
    }

    if (existingIdx !== undefined) {
      const prev = merged[existingIdx];
      merged[existingIdx] = {
        ...prev,
        // 仅刷新客观学情字段，严格保留课导本地笔记与手动标记
        nickname: extracted.nickname ?? prev.nickname,
        parentTitle: extracted.parentTitle ?? prev.parentTitle,
        programTrack: extracted.programTrack
          ? normalizeTrack(extracted.programTrack)
          : prev.programTrack,
        subject: extracted.subject ? normalizeSubject(extracted.subject) : prev.subject,
        cohort: extracted.cohort ?? prev.cohort,
        currentUnit: extracted.currentUnit ?? prev.currentUnit,
        completionRate:
          extracted.completionRate !== undefined
            ? Math.max(0, Math.min(100, parseNumber(extracted.completionRate, prev.completionRate)))
            : prev.completionRate,
        remainingLessons:
          extracted.remainingLessons !== undefined
            ? Math.max(0, parseNumber(extracted.remainingLessons, prev.remainingLessons))
            : prev.remainingLessons,
        daysUntilExpiry:
          extracted.daysUntilExpiry !== undefined
            ? parseNumber(extracted.daysUntilExpiry, prev.daysUntilExpiry ?? 30)
            : prev.daysUntilExpiry,
        campDay:
          extracted.campDay !== undefined
            ? parseNumber(extracted.campDay, prev.campDay ?? 1)
            : prev.campDay,
        daysInactive:
          extracted.daysInactive !== undefined
            ? Math.max(0, parseNumber(extracted.daysInactive, prev.daysInactive))
            : prev.daysInactive,
        homeworkPending:
          extracted.homeworkPending !== undefined
            ? parseBool(extracted.homeworkPending)
            : prev.homeworkPending,
        levelStuck:
          extracted.levelStuck !== undefined ? parseBool(extracted.levelStuck) : prev.levelStuck,
        stuckDetail: extracted.stuckDetail ?? prev.stuckDetail,
        highlightDetail: extracted.highlightDetail ?? prev.highlightDetail,
        refundRisk:
          extracted.refundRisk !== undefined ? parseBool(extracted.refundRisk) : prev.refundRisk,
        renewalStatus: extracted.renewalStatus
          ? normalizeRenewalStatus(extracted.renewalStatus)
          : prev.renewalStatus,
      };
      updatedCount += 1;
      return;
    }

    const track = extracted.programTrack ? normalizeTrack(extracted.programTrack) : '正价班';
    const newStudent: Student = {
      id: `stu-imp-${Date.now()}-${rowIdx}`,
      maskedId: finalMaskedId,
      nickname: finalNickname,
      parentTitle: extracted.parentTitle || `${finalNickname}家长`,
      parentStyleTags: [],
      programTrack: track,
      subject: extracted.subject ? normalizeSubject(extracted.subject) : '图形化',
      cohort: finalCohort,
      currentUnit: extracted.currentUnit || '待同步单元',
      completionRate:
        extracted.completionRate !== undefined
          ? Math.max(0, Math.min(100, parseNumber(extracted.completionRate, 80)))
          : 80,
      remainingLessons:
        extracted.remainingLessons !== undefined
          ? Math.max(0, parseNumber(extracted.remainingLessons, track === '体验营' ? 3 : 16))
          : track === '体验营'
            ? 3
            : 16,
      daysUntilExpiry:
        extracted.daysUntilExpiry !== undefined
          ? parseNumber(extracted.daysUntilExpiry, 45)
          : track === '正价班'
            ? 45
            : null,
      campDay:
        extracted.campDay !== undefined
          ? parseNumber(extracted.campDay, 1)
          : track === '体验营'
            ? 1
            : null,
      daysInactive:
        extracted.daysInactive !== undefined
          ? Math.max(0, parseNumber(extracted.daysInactive, 0))
          : 0,
      homeworkPending:
        extracted.homeworkPending !== undefined ? parseBool(extracted.homeworkPending) : false,
      levelStuck:
        extracted.levelStuck !== undefined ? parseBool(extracted.levelStuck) : false,
      stuckDetail: extracted.stuckDetail || '',
      highlightDetail: extracted.highlightDetail || '',
      refundRisk:
        extracted.refundRisk !== undefined ? parseBool(extracted.refundRisk) : false,
      renewalStatus: extracted.renewalStatus
        ? normalizeRenewalStatus(extracted.renewalStatus)
        : '未到期',
      nextFollowUpDate: null,
      lastContactDate: null,
      lastFeedbackDate: null,
      manualTierOverride: null,
      snoozeUntil: null,
      archived: false,
      notes: '',
    };

    const nextIdx = merged.length;
    merged.push(newStudent);
    byMaskedId.set(finalMaskedId.toLowerCase(), nextIdx);
    byNameCohort.set(`${finalNickname}::${finalCohort}`.toLowerCase(), nextIdx);
    createdCount += 1;
  });

  return {
    createdCount,
    updatedCount,
    skippedCount,
    maskedPhoneCount,
    warnings,
    mergedStudents: merged,
  };
}
