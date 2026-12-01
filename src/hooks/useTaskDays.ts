import { tasksInRangeQuery } from '@/db/queries/tasks';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

/** The tasks (day, subject, exam) between `from` and `to`, in start order, for the day strip's dots. */
export function useTaskDays(from: number, to: number) {
  const { data } = useLiveQuery(tasksInRangeQuery(from, to), [from, to]);
  return useMemo(() => data.map(r => ({ date: r.date, subjectId: r.subjectId, planId: r.planId })), [data]);
}
