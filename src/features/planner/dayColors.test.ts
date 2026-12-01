import { dayColors, textOn } from './dayColors';

const colors: Record<string, string> = { math: '#7B4FD6', bio: '#2E7D4F', art: '#E0A33A' };
const colorOf = (id: string) => colors[id];
const exams = [
  { id: 'e-math', subjectId: 'math', examDate: 10, difficulty: 3 },
  { id: 'e-bio', subjectId: 'bio', examDate: 20, difficulty: 5 },
];

describe('dayColors', () => {
  it('uses the harder exam subject on a shared study day', () => {
    const map = dayColors([
      { date: 1, subjectId: 'math', planId: 'e-math' },
      { date: 1, subjectId: 'bio', planId: 'e-bio' },
    ], exams, colorOf);
    expect(map.get(1)).toEqual({ color: colors.bio, subjectId: 'bio', exam: false });
  });

  it('puts exam sessions ahead of tasks with no exam', () => {
    const map = dayColors([
      { date: 2, subjectId: 'art' },
      { date: 2, subjectId: 'math', planId: 'e-math' },
    ], exams, colorOf);
    expect(map.get(2)?.subjectId).toBe('math');
    expect(dayColors([{ date: 3, subjectId: 'art' }], exams, colorOf).get(3)?.subjectId).toBe('art');
  });

  it('marks exam days in the exam subject colour, over study sessions', () => {
    const map = dayColors([{ date: 10, subjectId: 'bio', planId: 'e-bio' }], exams, colorOf);
    expect(map.get(10)).toEqual({ color: colors.math, subjectId: 'math', exam: true });
    expect(map.get(20)).toEqual({ color: colors.bio, subjectId: 'bio', exam: true });
  });

  it('can prefer one exam when two fall on the same day', () => {
    const same = [...exams, { id: 'e-art', subjectId: 'art', examDate: 20, difficulty: 1 }];
    expect(dayColors([], same, colorOf).get(20)?.subjectId).toBe('bio');
    expect(dayColors([], same, colorOf, { preferExamId: 'e-art' }).get(20)?.subjectId).toBe('art');
  });

  it('picks readable text', () => {
    expect(textOn('#1F6F6A')).toBe('#FFFFFF');
    expect(textOn('#E0A33A')).toBe('#1A1A1A');
  });
});
