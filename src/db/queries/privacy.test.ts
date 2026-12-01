// "Clear study history" against the real migrations in SQLite in memory.
import { isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { focusSessions, ghostState, plannedSessions, settings, studyPlans, subjects, tasks } from '@/db/schema';
import { getExamCardState, setExamDone } from '@/features/planner/examsRepo';
import { clearAllData, clearStudyHistory, clearSubjects } from './privacy';

jest.mock('@/db/client', () => {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  const { readFileSync } = jest.requireActual('node:fs');
  const { join } = jest.requireActual('node:path');
  const { drizzle } = jest.requireActual('drizzle-orm/expo-sqlite');
  const sqlite = new DatabaseSync(':memory:');
  for (const name of ['0000_safe_hitman.sql', '0001_icy_diamondback.sql', '0002_accounts.sql', '0003_drop_local_accounts.sql', '0004_exam_difficulty.sql']) {
    sqlite.exec(readFileSync(join(process.cwd(), 'drizzle', name), 'utf8'));
  }
  const execute = (sql: string, params: unknown[], raw: boolean) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(raw);
    if (statement.columns().length) {
      const rows = statement.all(...params);
      return { getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
    }
    const result = statement.run(...params);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  };
  return { db: drizzle({ prepareSync: (sql: string) => ({
    executeSync: (params: unknown[]) => execute(sql, params, false),
    executeForRawResultSync: (params: unknown[]) => execute(sql, params, true),
  }) }) };
});
jest.mock('@/db/id', () => ({ newId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('@/lib/supabase', () => ({ supabaseConfigured: false, supabase: {} }));
// The server counts Free generations; the tests stand in for it with a simple monthly counter.
const mockReserve = jest.fn();
jest.mock('@/features/subscription/generationQuotaRepo', () => ({
  reserveGeneration: () => mockReserve(), getGenerationQuota: jest.fn(),
}));
jest.mock('@/features/timer/notifications', () => ({ cancelTimerNotifications: jest.fn(), scheduleTimerNotifications: jest.fn() }));

type SoftTable = typeof subjects | typeof studyPlans | typeof tasks | typeof plannedSessions | typeof focusSessions | typeof ghostState;
/** Rows of `table` that aren't soft-deleted. */
const live = <T = Record<string, unknown>>(table: SoftTable) =>
  db.select().from(table as typeof subjects).where(isNull(table.deletedAt)).all() as unknown as T[];

function seed() {
  const t = Date.now();
  db.delete(subjects).run(); db.delete(studyPlans).run(); db.delete(tasks).run();
  db.delete(plannedSessions).run(); db.delete(focusSessions).run(); db.delete(settings).run(); db.delete(ghostState).run();
  db.insert(subjects).values({ id: 's1', name: 'Math', color: '#000000', updatedAt: t }).run();
  db.insert(studyPlans).values({ id: 'e1', subjectId: 's1', examDate: t + 86_400_000 * 5, updatedAt: t }).run();
  db.insert(tasks).values([
    { id: 't1', title: 'Read', subjectId: 's1', date: t, startMinute: 540, endMinute: 600, updatedAt: t },
    { id: 't2', title: 'Done', subjectId: 's1', date: t, startMinute: 600, endMinute: 660, done: true, updatedAt: t },
    { id: 't3', title: 'Missed', subjectId: 's1', date: t - 2 * 86_400_000, startMinute: 600, endMinute: 660, updatedAt: t },
  ]).run();
  db.insert(plannedSessions).values([
    { id: 'p1', planId: 'e1', subjectId: 's1', date: t, blocks: 2, updatedAt: t },
    { id: 'p2', planId: 'e1', subjectId: 's1', date: t, blocks: 2, completedBlocks: 2, updatedAt: t },
    { id: 'p3', planId: 'task:t2', subjectId: 's1', date: t, blocks: 1, updatedAt: t },
    { id: 'p4', planId: 'e1', subjectId: 's1', date: t - 86_400_000, blocks: 2, updatedAt: t },
  ]).run();
  db.insert(focusSessions).values([
    { id: 'f1', startedAt: t - 3_600_000, durationSec: 1500, completed: true, updatedAt: t },
    { id: 'f2', startedAt: t - 1_800_000, durationSec: 600, completed: false, updatedAt: t },
  ]).run();
  db.insert(ghostState).values({ id: 'g1', name: 'Boo', level: 4, xp: 300, equippedExpression: 'focused', updatedAt: t }).run();
  return t;
}

test('Clear study history erases only past sessions: the focus log, and finished or past tasks', async () => {
  const t = seed();
  await setExamDone('e1', true);

  expect(await clearStudyHistory()).toEqual({ tasks: 2, focus: 2 });

  expect(live(focusSessions)).toHaveLength(0);
  expect(live<{ id: string }>(tasks).map(r => r.id)).toEqual(['t1']);
  expect(live<{ id: string }>(plannedSessions).map(r => r.id)).toEqual(['p1']);
  expect((await getExamCardState()).done).toEqual([]);
  // Soft deletes with a new updatedAt, so sync uploads them.
  expect(db.select().from(tasks).all().find(r => r.id === 't2')!.updatedAt).toBeGreaterThanOrEqual(t);
  expect(live(subjects)).toHaveLength(1);
  expect(live(studyPlans)).toHaveLength(1);
});

test('Clear subjects & study data erases every subject, exam, task and session, and keeps Reti and settings', async () => {
  seed();
  expect(await clearSubjects()).toBe(1);
  expect(live(subjects)).toHaveLength(0);
  expect(live(studyPlans)).toHaveLength(0);
  expect(live(tasks)).toHaveLength(0);
  expect(live(plannedSessions)).toHaveLength(0);
  expect(live(focusSessions)).toHaveLength(0);
  expect(live<{ name: string }>(ghostState)[0].name).toBe('Boo');
});

test('Clear all app data erases everything, resets Reti and settings, and keeps sign-in and Premium', async () => {
  seed();
  db.insert(settings).values([
    { key: 'user.preferences', value: '{"dateFormat":"MDY"}', updatedAt: 1 },
    { key: 'subscription.plan', value: '"premium"', updatedAt: 1 },
    { key: 'session', value: '"s"', updatedAt: 1 },
  ]).run();
  const removed = await clearAllData();
  for (const table of [subjects, studyPlans, tasks, plannedSessions, focusSessions]) expect(live(table)).toHaveLength(0);
  expect(live<{ name: string; level: number; xp: number; equippedExpression: string }>(ghostState)[0])
    .toMatchObject({ name: 'Reti', level: 1, xp: 0, equippedExpression: 'neutral' });
  expect(removed).toContain('user.preferences');
  expect(db.select().from(settings).all().map(r => r.key).sort()).toEqual(['session', 'subscription.plan']);
});
