import { describe, expect, it } from 'vitest';
import {
  inferColumnMapping,
  maskPhoneValue,
  parseCsvText,
  planImportMerge,
} from '@/domain/import-pipeline';
import { createNanjingDemoData } from '@/fixtures/nanjing-demo';
import { validateWorkbenchSnapshot } from '@/storage/repository';

describe('表格清洗、脱敏与增量合并管线（import-pipeline）', () => {
  it('应自动脱敏明文 11 位手机号，且绝不写入完整手机号', () => {
    const res = maskPhoneValue('妈妈手机 13812345678（晚上接听）');
    expect(res.didMask).toBe(true);
    expect(res.masked).toBe('妈妈手机 尾号5678（晚上接听）');
    expect(res.masked).not.toContain('13812345678');
  });

  it('应支持带引号逗号的 CSV 及制表符粘贴，并自动识别中文表头映射', () => {
    const csv = [
      '学员编号,学员昵称,家长称呼,手机号,班型,科目,班级,完课率,剩余课时,未登录天数,未交作业',
      'NJ-3812,宇航,"宇航妈妈,备注",13900008899,正价班,Python,南京Python进阶L2-3班,72%,5,1,否',
      ',新学员朵朵,朵朵妈妈,13711112233,体验营,图形化,12月体验营,85%,3,0,是',
    ].join('\n');

    const parsed = parseCsvText(csv);
    expect(parsed.headers).toHaveLength(11);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]['家长称呼']).toBe('宇航妈妈,备注');

    const mapping = inferColumnMapping(parsed.headers);
    expect(mapping['手机号']).toBe('phoneToMask');
    expect(mapping['学员昵称']).toBe('nickname');
    expect(mapping['未交作业']).toBe('homeworkPending');
  });

  it('增量合并时只更新客观学情，绝不覆盖课导本地笔记与手动标记', () => {
    const demo = createNanjingDemoData('2026-12-27');
    const originalFirst = demo.students[0]; // NJ-3812 宇航，有重要本地 notes 与 parentStyleTags
    originalFirst.manualTierOverride = 'red';

    const rows = [
      {
        学员编号: 'NJ-3812',
        学员昵称: '宇航',
        手机号: '13811119999',
        完课率: '81%',
        剩余课时: '5',
        未登录天数: '0',
        未交作业: '否',
      },
      {
        学员昵称: '新来的豆豆',
        手机号: '15900004321',
        班型: '体验营',
        科目: 'C++',
        班级: '南京C++体验营',
        完课率: '60%',
      },
    ];

    const map = inferColumnMapping(Object.keys(rows[0]));
    map['班型'] = 'programTrack';
    map['科目'] = 'subject';
    map['班级'] = 'cohort';

    const plan = planImportMerge(rows, map, demo.students);
    expect(plan.updatedCount).toBe(1);
    expect(plan.createdCount).toBe(1);
    expect(plan.maskedPhoneCount).toBe(2);

    const updatedYuhang = plan.mergedStudents.find((s) => s.maskedId === 'NJ-3812');
    expect(updatedYuhang?.completionRate).toBe(81);
    expect(updatedYuhang?.daysInactive).toBe(0);
    expect(updatedYuhang?.homeworkPending).toBe(false);
    // 关键不变量：本地手写备注与偏好标签原封不动
    expect(updatedYuhang?.notes).toBe(originalFirst.notes);
    expect(updatedYuhang?.parentStyleTags).toEqual(originalFirst.parentStyleTags);
    expect(updatedYuhang?.manualTierOverride).toBe('red');

    const newStu = plan.mergedStudents.find((s) => s.nickname === '新来的豆豆');
    expect(newStu?.maskedId).toBe('HT-4321');
    expect(JSON.stringify(newStu)).not.toContain('15900004321');
  });

  it('快照校验应拦截版本号错误或损坏的 JSON 文件', () => {
    const validDemo = createNanjingDemoData('2026-12-27');
    expect(validateWorkbenchSnapshot(validDemo).valid).toBe(true);
    expect(validateWorkbenchSnapshot({ schemaVersion: 99 }).valid).toBe(false);
    expect(validateWorkbenchSnapshot(null).valid).toBe(false);
  });
});
