import { describe, expect, it } from 'vitest';
import {
  buildProgressFeedback,
  buildStudentVariables,
  extractTemplateVariables,
  renderScriptTemplate,
} from '@/domain/template-engine';
import { createNanjingDemoData } from '@/fixtures/nanjing-demo';

describe('话术与学情评语引擎（template-engine）', () => {
  it('应准确提取变量并替换已提供值，缺失变量以【变量名】提示', () => {
    const tpl = '{{家长称呼}}您好，{{学员昵称}}在{{当前单元}}还需注意{{自定义备注}}';
    expect(extractTemplateVariables(tpl)).toEqual([
      '家长称呼',
      '学员昵称',
      '当前单元',
      '自定义备注',
    ]);

    const demo = createNanjingDemoData('2026-12-27');
    const vars = buildStudentVariables(demo.students[0], '林老师');
    const res = renderScriptTemplate(tpl, vars);

    expect(res.rendered).toContain('宇航妈妈您好，宇航在L2 第8课·嵌套循环画星图');
    expect(res.rendered).toContain('【自定义备注】');
    expect(res.missingVariables).toEqual(['自定义备注']);
  });

  it('学情评语拼装器在不同语气和变体下应产出不雷同的自然文案', () => {
    const demo = createNanjingDemoData('2026-12-27');
    const stu = demo.students[1];
    const v0 = buildProgressFeedback({
      student: stu,
      focusLevel: '非常专注',
      highlights: ['独立拆解了逻辑步骤'],
      improvements: ['注意数组边界检查'],
      tone: '温暖鼓励',
      variantIndex: 0,
    });
    const v1 = buildProgressFeedback({
      student: stu,
      focusLevel: '非常专注',
      highlights: ['独立拆解了逻辑步骤'],
      improvements: ['注意数组边界检查'],
      tone: '温暖鼓励',
      variantIndex: 1,
    });
    const pro = buildProgressFeedback({
      student: stu,
      focusLevel: '非常专注',
      highlights: ['独立拆解了逻辑步骤'],
      improvements: ['注意数组边界检查'],
      tone: '专业严谨',
      variantIndex: 0,
    });

    expect(v0).toContain('乐乐');
    expect(v0).not.toBe(v1);
    expect(pro).toContain('1. 学习完成度');
  });
});
