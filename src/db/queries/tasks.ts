import { and, asc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { db } from '../client';
import { newId } from '../id';
import { plannedSessions, settings, tasks } from '../schema';
import { bumpData } from '@/stores/dataVersion';
import { refreshSessionReminders } from '@/features/timer/reminders';

/** Query builder for one day's tasks, sorted by start time. Pass it to useLiveQuery. */
export const tasksForDateQuery = (date: number) =>
  db
    .select()
    .from(tasks)
    .where(and(eq(tasks.date, date), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.startMinute));

export type Task = typeof tasks.$inferSelect;

export async function addTask(input: {
  title: string;
  subjectId: string;
  date: number;
  startMinute: number;
  endMinute: number;
  notificationSound?: string;
  hasPomodoro?: boolean;
}) {
  const id = newId();
  await db.insert(tasks).values({ id, updatedAt: Date.now(), ...input });
  bumpData();
  void refreshSessionReminders(); // 5-minute and start reminders with its Notification Sound
  return id;
}

/** One task by id (null when missing or deleted). Used by Edit Task. */
export async function getTask(id: string): Promise<Task | null> {
  const rows = await db.select().from(tasks).where(and(eq(tasks.id, id), isNull(tasks.deletedAt))).limit(1);
  return rows[0] ?? null;
}

/** Saves an edited plain task (Edit Task screen). */
export async function updateTask(id: string, input: {
  title: string;
  subjectId: string;
  date: number;
  startMinute: number;
  endMinute: number;
  notificationSound?: string;
}) {
  await db.update(tasks).set({ ...input, updatedAt: Date.now() }).where(eq(tasks.id, id));
  bumpData();
  void refreshSessionReminders(); // the reminders follow the new time and sound
  return id;
}

export async function setTaskDone(id: string, done: boolean) {
  const now = Date.now();
  db.transaction(tx => {
    const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
    tx.update(tasks).set({ done, updatedAt: now }).where(eq(tasks.id, id)).run();
    if (task?.source === 'generated') {
      const session = tx.select().from(plannedSessions).where(eq(plannedSessions.id, id)).get();
      if (session) tx.update(plannedSessions).set({ completedBlocks: done ? session.blocks : 0, updatedAt: now })
        .where(eq(plannedSessions.id, id)).run();
    }
  });
  bumpData();
  void refreshSessionReminders(); // a ticked task doesn't remind
}

export async function deleteTask(id: string) {
  const now = Date.now();
  // Soft delete. Its Pomodoro session (if scheduled) goes too, so it leaves Upcoming Sessions on every phone.
  db.transaction(tx => {
    const task = tx.select().from(tasks).where(eq(tasks.id, id)).get();
    // A study-plan task (made from an exam's study plan): the plan has a total number of study blocks,
    // and the automatic scheduler re-adds any that are missing, so a deleted one came back as a new task.
    // Deleting it now skips those blocks: the plan's total goes down by what this session had left.
    if (task?.source === 'generated' && task.planId) {
      const session = tx.select().from(plannedSessions).where(eq(plannedSessions.id, id)).get();
      const blocksLeft = session ? Math.max(0, session.blocks - session.completedBlocks) : 0;
      const key = `exam-prefs:${task.planId}`;
      const row = tx.select().from(settings).where(eq(settings.key, key)).get();
      if (row && blocksLeft > 0) {
        try {
          const prefs = JSON.parse(row.value) as { totalBlocks?: number };
          if (typeof prefs.totalBlocks === 'number') {
            const value = JSON.stringify({ ...prefs, totalBlocks: Math.max(0, prefs.totalBlocks - blocksLeft) });
            tx.update(settings).set({ value, updatedAt: now }).where(eq(settings.key, key)).run();
          }
        } catch {
          // unreadable preferences: leave them; the scheduler validates its own input
        }
      }
    }
    tx.update(tasks).set({ deletedAt: now, updatedAt: now }).where(eq(tasks.id, id)).run();
    tx.update(plannedSessions).set({ deletedAt: now, updatedAt: now })
      .where(and(or(eq(plannedSessions.id, id), eq(plannedSessions.planId, `task:${id}`)), isNull(plannedSessions.deletedAt))).run();
  });
  bumpData();
  void refreshSessionReminders();
}

/** Tasks between two days (inclusive), in start order. Used for the coloured dots on the day strip. */
export const tasksInRangeQuery = (from: number, to: number) =>
  db
    .select({ date: tasks.date, subjectId: tasks.subjectId, planId: tasks.planId })
    .from(tasks)
    .where(and(gte(tasks.date, from), lte(tasks.date, to), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.date), asc(tasks.startMinute));

/** Tasks between two days (inclusive) with what the month calendar's chips need, sorted by day then start time. */
export const taskChipsInRangeQuery = (from: number, to: number) =>
  db
    .select({ id: tasks.id, title: tasks.title, subjectId: tasks.subjectId, date: tasks.date, done: tasks.done })
    .from(tasks)
    .where(and(gte(tasks.date, from), lte(tasks.date, to), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.date), asc(tasks.startMinute));

export type TaskChip = { id: string; title: string; subjectId: string; date: number; done: boolean };
