import { addDays, getTodayIso } from '@/domain/date-utils';
import { createNanjingDemoData } from '@/fixtures/nanjing-demo';
import type { ProgramTrack, RenewalStatus, Student, Subject, WorkbenchData } from '@/domain/types';

/**
 * break-ui 专用极端真实数据夹具（650 名学员）：
 * 前 6 条刻意分散覆盖现实中最容易撑破布局的边界值：
 * 1. 超长带 emoji 和符号的企微备注名 / 班级名
 * 2. 单字姓名 + 缺失单元/亮点
 * 3. 超长不可折行 Python 报错堆栈文本
 * 4. 含类 HTML 字符 `<script>` 的文本（验证正确转义）
 * 5. 0 课时 + 0 天到期 + 退费预警全叠加
 * 6. 650 行规模验证 Virtuoso 虚拟滚动丝滑不掉帧
 */
export function createWorstCaseData(todayIso: string = getTodayIso()): WorkbenchData {
  const base = createNanjingDemoData(todayIso);

  const adversarialHead: Student[] = [
    {
      id: 'wc-01',
      maskedId: 'NJ-LONG-2026-99887766',
      nickname: '欧阳慕容子轩小朋友🌟🚀',
      parentTitle: '欧阳慕容子轩妈妈（南京建邺区河西外校四年级3班·仅工作日20:30后方便接听）',
      parentStyleTags: [
        '工作日20:30后电访',
        '重点关注蓝桥杯与GESP三级考级冲刺',
        '每次作业需附详细语音拆解',
        '价格敏感需先发对比方案',
      ],
      programTrack: '正价班',
      subject: 'Python',
      cohort: '南京河西秋季周末Python高阶竞赛冲刺L3-超长班级名称测试01班',
      currentUnit: 'L3 第18课·递归分治与深度优先搜索迷宫最短路径综合项目实战',
      completionRate: 100,
      remainingLessons: 0,
      daysUntilExpiry: 0,
      campDay: null,
      daysInactive: 19,
      homeworkPending: true,
      levelStuck: true,
      stuckDetail:
        'Traceback(most_recent_call_last):File"/users/hetao_student/projects/super_long_unbreakable_filename_v12_final.py",line42,in<module>IndentationError:unindent_does_not_match_any_outer_indentation_level',
      highlightDetail: '超强逻辑拆解与自主调试能力，曾连续12周保持全勤满星',
      refundRisk: true,
      renewalStatus: '犹豫异议',
      nextFollowUpDate: addDays(todayIso, -5),
      lastContactDate: addDays(todayIso, -9),
      lastFeedbackDate: null,
      manualTierOverride: null,
      snoozeUntil: null,
      archived: false,
      notes: '极端长文本备注测试：https://very-long-unbreakable-domain-example.hetao101.internal/student/report/2026/q4/review?id=99887766554433221100',
    },
    {
      id: 'wc-02',
      maskedId: 'A1',
      nickname: '一',
      parentTitle: '妈',
      parentStyleTags: [],
      programTrack: '体验营',
      subject: '图形化',
      cohort: '营',
      currentUnit: '',
      completionRate: 0,
      remainingLessons: 1,
      daysUntilExpiry: null,
      campDay: 5,
      daysInactive: 7,
      homeworkPending: true,
      levelStuck: false,
      stuckDetail: '',
      highlightDetail: '',
      refundRisk: false,
      renewalStatus: '待沟通',
      nextFollowUpDate: null,
      lastContactDate: null,
      lastFeedbackDate: null,
      manualTierOverride: null,
      snoozeUntil: null,
      archived: false,
      notes: '',
    },
    {
      id: 'wc-03',
      maskedId: 'NJ-XSS-03',
      nickname: '<b>小测</b> & "引号"',
      parentTitle: '<img src=x onerror=alert(1)>家长',
      parentStyleTags: ['<script>safe</script>'],
      programTrack: '正价班',
      subject: 'C++',
      cohort: '南京C++测试班',
      currentUnit: 'C++ <iostream> && std::vector<int>',
      completionRate: 49,
      remainingLessons: 2,
      daysUntilExpiry: 3,
      campDay: null,
      daysInactive: 4,
      homeworkPending: true,
      levelStuck: true,
      stuckDetail: 'std::cout << a[1000000] << std::endl; // Segmentation fault',
      highlightDetail: '',
      refundRisk: false,
      renewalStatus: '高意向',
      nextFollowUpDate: todayIso,
      lastContactDate: null,
      lastFeedbackDate: addDays(todayIso, -30),
      manualTierOverride: null,
      snoozeUntil: null,
      archived: false,
      notes: '验证 React 自动转义，不触发任何 HTML 注入。',
    },
  ];

  const tracks: ProgramTrack[] = ['正价班', '体验营'];
  const subjects: Subject[] = ['图形化', 'Python', 'C++'];
  const statuses: RenewalStatus[] = [
    '未到期',
    '待沟通',
    '高意向',
    '犹豫异议',
    '已续费',
    '已转化',
  ];

  const generated: Student[] = Array.from({ length: 647 }, (_, i) => {
    const idx = i + 4;
    const track = tracks[i % 5 === 0 ? 1 : 0];
    const subject = subjects[i % 3];
    const status = statuses[i % statuses.length];
    const isRedZone = i % 9 === 0;
    const isYellowZone = !isRedZone && i % 4 === 0;
    const isArchived = i % 37 === 0;

    return {
      id: `wc-bulk-${idx}`,
      maskedId: `NJ-${String(1000 + idx).padStart(4, '0')}`,
      nickname: `压测学员${idx}`,
      parentTitle: `压测学员${idx}${i % 2 === 0 ? '妈妈' : '爸爸'}`,
      parentStyleTags: i % 3 === 0 ? ['晚间19点后联系'] : [],
      programTrack: track,
      subject,
      cohort: `南京${subject}${track}${(i % 8) + 1}班`,
      currentUnit: `${subject} 第${(i % 16) + 1}课·核心实战`,
      completionRate: isRedZone ? 42 : isYellowZone ? 75 : 92,
      remainingLessons: isRedZone ? 2 : 12 + (i % 20),
      daysUntilExpiry: track === '正价班' ? (isRedZone ? 6 : 30 + (i % 90)) : null,
      campDay: track === '体验营' ? ((i % 5) + 1) : null,
      daysInactive: isRedZone ? 4 : i % 3,
      homeworkPending: isYellowZone || i % 7 === 0,
      levelStuck: i % 11 === 0,
      stuckDetail: i % 11 === 0 ? '循环边界条件卡壳' : '',
      highlightDetail: '课堂积极响应',
      refundRisk: i % 41 === 0,
      renewalStatus: status,
      nextFollowUpDate: i % 13 === 0 ? todayIso : null,
      lastContactDate: i % 5 === 0 ? todayIso : addDays(todayIso, -(1 + (i % 10))),
      lastFeedbackDate: addDays(todayIso, -(i % 20)),
      manualTierOverride: null,
      snoozeUntil: null,
      archived: isArchived,
      notes: '',
    };
  });

  return {
    ...base,
    isDemoData: true,
    students: [...adversarialHead, ...generated],
  };
}
