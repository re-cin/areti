import { and, eq, gt, inArray, isNull, like, lt, ne, notInArray, or, sql } from 'drizzle-orm';
import { startOfDay } from '@/lib/dates';
import Constants from 'expo-constants';
import { db } from '../client';
import {
  focusSessions,
  ghostState,
  plannedSessions,
  profile,
  settings,
  studyPlans,
  subjects,
  tasks,
} from '../schema';

/**
 * Everything the user has made in the app, as pretty-printed JSON.
 * Account passwords and the sign-in session are left out on purpose.
 */
export async function exportAllData(): Promise<string> {
  const active = isNull; // only rows that haven't been deleted
  const [subjectRows, planRows, sessionRows, focusRows, ghostRows, taskRows, profileRows, settingRows] =
    await Promise.all([
      db.select().from(subjects).where(active(subjects.deletedAt)),
      db.select().from(studyPlans).where(active(studyPlans.deletedAt)),
      db.select().from(plannedSessions).where(active(plannedSessions.deletedAt)),
      db.select().from(focusSessions).where(active(focusSessions.deletedAt)),
      db.select().from(ghostState).where(active(ghostState.deletedAt)),
      db.select().from(tasks).where(active(tasks.deletedAt)),
      db.select().from(profile).where(active(profile.deletedAt)),
      db.select().from(settings).where(ne(settings.key, 'session')),
    ]);

  return JSON.stringify(
    {
      app: 'areti',
      appVersion: Constants.expoConfig?.version ?? null,
      exportedAt: new Date().toISOString(),
      studySchedules: { subjects: subjectRows, studyPlans: planRows, plannedSessions: sessionRows, tasks: taskRows },
      timerHistory: focusRows,
      pet: ghostRows,
      profile: profileRows,
      settings: settingRows.map((s) => ({ ...s, value: safeParse(s.value) })),
    },
    null,
    2,
  );
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Soft delete (deletedAt + a new updatedAt), like every other delete, so the next sync erases it everywhere. */
const gone = (now: number) => ({ deletedAt: now, updatedAt: now });

function putSetting(tx: Tx, key: string, value: unknown, now: number) {
  const json = JSON.stringify(value);
  tx.insert(settings).values({ key, value: json, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value: json, updatedAt: now } }).run();
}

function eraseFocusLog(tx: Tx, now: number) {
  return tx.update(focusSessions).set(gone(now)).where(isNull(focusSessions.deletedAt)).returning({ id: focusSessions.id }).all().length;
}

/** Every exam, task and scheduled session (each one belongs to a subject). */
function eraseStudyPlans(tx: Tx, now: number) {
  tx.update(tasks).set(gone(now)).where(isNull(tasks.deletedAt)).run();
  tx.update(plannedSessions).set(gone(now)).where(isNull(plannedSessions.deletedAt)).run();
  tx.update(studyPlans).set(gone(now)).where(isNull(studyPlans.deletedAt)).run();
  tx.update(settings).set({ value: 'false', updatedAt: now }).where(like(settings.key, 'exam-done:%')).run();
  putSetting(tx, 'planner.protectedSubjects', [], now);
}

function eraseSubjects(tx: Tx, now: number) {
  return tx.update(subjects).set(gone(now)).where(isNull(subjects.deletedAt)).returning({ id: subjects.id }).all().length;
}

/**
 * "Clear study history": past sessions only. Erases the focus log (so statistics, the streak and
 * Reti's level and XP start again), every task and scheduled session from before today, finished
 * ones from any day, and the exam ticks. Today's and upcoming plans, exams and subjects stay.
 * Returns how many tasks and focus sessions were cleared.
 */
export async function clearStudyHistory(now = Date.now()): Promise<{ tasks: number; focus: number }> {
  const today = startOfDay(now);
  return db.transaction((tx) => {
    const focus = eraseFocusLog(tx, now);
    const past = tx.update(tasks).set(gone(now)).where(and(isNull(tasks.deletedAt), or(eq(tasks.done, true), lt(tasks.date, today))))
      .returning({ id: tasks.id }).all();
    tx.update(plannedSessions).set(gone(now)).where(and(isNull(plannedSessions.deletedAt), or(lt(plannedSessions.date, today),
      and(gt(plannedSessions.completedBlocks, 0), sql`${plannedSessions.completedBlocks} >= ${plannedSessions.blocks}`)))).run();
    if (past.length) {
      tx.update(plannedSessions).set(gone(now)).where(and(isNull(plannedSessions.deletedAt),
        inArray(plannedSessions.planId, past.map(t => `task:${t.id}`)))).run();
    }
    tx.update(settings).set({ value: 'false', updatedAt: now }).where(like(settings.key, 'exam-done:%')).run();
    return { tasks: past.length, focus };
  });
}

/**
 * "Clear subjects & study data": every subject, exam, task and session, past (the focus log) and
 * upcoming. Reti's name and looks and all settings stay; his level and XP come from the focus log,
 * so they start again. Returns how many subjects were cleared.
 */
export async function clearSubjects(): Promise<number> {
  const now = Date.now();
  return db.transaction((tx) => {
    eraseFocusLog(tx, now);
    eraseStudyPlans(tx, now);
    return eraseSubjects(tx, now);
  });
}

/**
 * Settings that survive "Clear all app data": the sign-in, Premium, the Pomodoro running on this
 * phone (reset separately), and downloaded content caches / one-time migration markers.
 */
export const KEPT_SETTINGS = ['session', 'timer.state', 'subscription.plan', 'petContent.v1', 'remoteSounds.v1', 'pomodoro.timingReset.v1'];

/**
 * "Clear all app data": everything above, Reti back to a new pet (name, level, XP, expressions),
 * and every setting back to its default (preferences, timer, daily goal, planner…).
 * The account itself, sign-in and Premium stay. Returns the setting keys removed (to remove them
 * on the account too).
 */
export async function clearAllData(): Promise<string[]> {
  const now = Date.now();
  return db.transaction((tx) => {
    eraseFocusLog(tx, now);
    eraseStudyPlans(tx, now);
    eraseSubjects(tx, now);
    tx.update(ghostState).set({ name: 'Reti', level: 1, xp: 0, equippedExpression: 'neutral', unlockedExpressions: '["neutral"]', updatedAt: now })
      .where(isNull(ghostState.deletedAt)).run();
    const removed = tx.delete(settings).where(notInArray(settings.key, KEPT_SETTINGS)).returning({ key: settings.key }).all();
    return removed.map(r => r.key);
  });
}

function safeParse(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
