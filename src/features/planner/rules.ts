// Planner constants and helpers. Pure TypeScript: NO imports from Expo or React Native here,
// so this logic is easy to test and can move to any setup later.
export const FOCUS_BLOCK_MIN = 25;
export const SHORT_BREAK_MIN = 5;
export const LONG_BREAK_MIN = 30; // minimum length of the long break
export const MAX_CONTINUOUS_STUDY_MIN = 120; // at most 2 hours of focus before a long break

/** Stored difficulty 1/3/5 (Low/Medium/High) gets study-time weights 1/2/3. */
export function difficultyWeight(difficulty: number): number {
  const value = Number.isFinite(difficulty) ? Math.min(5, Math.max(1, difficulty)) : 3;
  return 1 + (value - 1) / 2;
}

/** Most focus blocks allowed in one run before a long break is required. */
export const maxBlocksPerRun = (blockMin = FOCUS_BLOCK_MIN) =>
  Math.max(1, Math.floor(MAX_CONTINUOUS_STUDY_MIN / blockMin));

/**
 * Split a number of focus blocks into runs, each short enough to respect the
 * "2 hours then a 30 minute break" rule. Example (25 min blocks): 9 blocks -> [4, 4, 1].
 */
export function splitIntoRuns(blocks: number, blockMin = FOCUS_BLOCK_MIN): number[] {
  const max = maxBlocksPerRun(blockMin);
  const runs: number[] = [];
  let left = Math.max(0, Math.floor(blocks));
  while (left > 0) {
    const run = Math.min(max, left);
    runs.push(run);
    left -= run;
  }
  return runs;
}

/**
 * Study-hour goal per exam by difficulty (Low 1–2, Medium 3, High 4–5): [minimum, maximum] hours.
 */
export function studyGoalHours(difficulty: number): [number, number] {
  if (difficulty >= 4) return [15, 20];
  if (difficulty <= 2) return [3, 6];
  return [8, 12];
}

/**
 * Focus blocks to plan for an exam. The standard is one Pomodoro set a day (focus count × focus time)
 * on every study day until the exam. If that reaches the minimum hours, it plans up to the maximum
 * (never more than one set a day). If it doesn't, it plans the minimum anyway: the scheduler then puts
 * the extra blocks onto the study days as additional sets.
 */
export function studyGoalBlocks(difficulty: number, studyDays: number, focusCount: number, focusMin: number): number {
  const [minHours, maxHours] = studyGoalHours(difficulty);
  const block = Math.max(1, focusMin);
  const capacity = Math.max(0, studyDays) * Math.max(1, focusCount) * block;
  const target = capacity >= minHours * 60 ? Math.min(maxHours * 60, capacity) : minHours * 60;
  return Math.ceil(target / block);
}
