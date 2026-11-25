/**
 * The task filled in on Add Task while its Pomodoro settings are open (Schedule Pomodoro).
 * Nothing is saved until "Save & Schedule" on that screen; going back just drops it.
 * Kept in memory only, so it can't outlive the app session.
 */
export type TaskDraft = {
  /** Set when Add Task was editing an existing task. */
  editId?: string;
  title: string;
  subjectId: string;
  date: number;
  startMinute: number;
  endMinute: number;
  notificationSound: string;
};

let draft: TaskDraft | null = null;

export const setTaskDraft = (next: TaskDraft) => {
  draft = next;
};
export const getTaskDraft = (): TaskDraft | null => draft;
export const clearTaskDraft = () => {
  draft = null;
};
