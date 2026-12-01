/**
 * Which subject colour a calendar day shows.
 *
 * - A day with an exam shows that exam's subject colour (the harder exam if there are several).
 * - Otherwise it shows the colour of the highest-priority subject studied that day: sessions for a
 *   harder exam come first, then the nearer exam. Sessions that belong to no exam come last.
 */
export type ExamRef = { id: string; subjectId: string; examDate: number; difficulty: number };
export type DayEntry = { date: number; subjectId: string; planId?: string | null };
export type DayColor = { color: string; subjectId: string; exam: boolean };

const byPriority = (a: ExamRef, b: ExamRef) =>
  b.difficulty - a.difficulty || a.examDate - b.examDate || a.id.localeCompare(b.id);

export function dayColors(
  entries: DayEntry[],
  exams: ExamRef[],
  colorOf: (subjectId: string) => string | undefined,
  options: { preferExamId?: string } = {},
): Map<number, DayColor> {
  const examById = new Map(exams.map(exam => [exam.id, exam]));
  const out = new Map<number, DayColor>();

  // Study days: keep the best-ranked entry per day.
  const best = new Map<number, { entry: DayEntry; exam?: ExamRef; order: number }>();
  entries.forEach((entry, order) => {
    if (!colorOf(entry.subjectId)) return;
    const exam = entry.planId ? examById.get(entry.planId) : undefined;
    const current = best.get(entry.date);
    const better = !current
      || (exam && !current.exam)
      || (exam && current.exam && byPriority(exam, current.exam) < 0);
    if (better) best.set(entry.date, { entry, exam, order });
  });
  for (const [date, { entry }] of best) out.set(date, { color: colorOf(entry.subjectId)!, subjectId: entry.subjectId, exam: false });

  // Exam days win over study days.
  const examDays = new Map<number, ExamRef>();
  for (const exam of exams) {
    if (!colorOf(exam.subjectId)) continue;
    const current = examDays.get(exam.examDate);
    const preferred = options.preferExamId === exam.id;
    if (!current || (current.id !== options.preferExamId && (preferred || byPriority(exam, current) < 0))) examDays.set(exam.examDate, exam);
  }
  for (const [date, exam] of examDays) out.set(date, { color: colorOf(exam.subjectId)!, subjectId: exam.subjectId, exam: true });
  return out;
}

/** White or ink text, whichever reads better on `hex`. */
export function textOn(hex: string, light = '#FFFFFF', dark = '#1A1A1A'): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return light;
  const n = parseInt(m[1], 16);
  const channel = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  return lum > 0.4 ? dark : light;
}
