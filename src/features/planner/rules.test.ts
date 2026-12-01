import { difficultyWeight, maxBlocksPerRun, splitIntoRuns, studyGoalBlocks, studyGoalHours } from './rules';

it('maps the stored difficulty scale to safe study weights', () => {
  expect([1, 3, 5].map(difficultyWeight)).toEqual([1, 2, 3]);
  expect(difficultyWeight(Number.NaN)).toBe(2);
  expect(difficultyWeight(0)).toBe(1);
  expect(difficultyWeight(99)).toBe(3);
});

describe('2 hour rule', () => {
  it('allows 4 blocks of 25 min in one run', () => {
    expect(maxBlocksPerRun(25)).toBe(4);
  });

  it('splits long days into runs', () => {
    expect(splitIntoRuns(9)).toEqual([4, 4, 1]);
    expect(splitIntoRuns(3)).toEqual([3]);
    expect(splitIntoRuns(0)).toEqual([]);
  });
});

describe('study-hour goal by difficulty', () => {
  it('High 15–20 h, Medium 8–12 h, Low 3–6 h', () => {
    expect([5, 4, 3, 2, 1].map(studyGoalHours)).toEqual([[15, 20], [15, 20], [8, 12], [3, 6], [3, 6]]);
  });

  it('one 4 × 25 min set a day, up to the maximum when there are enough days', () => {
    // 30 days × 100 min = 50 h available: High plans its 20 h maximum (48 blocks).
    expect(studyGoalBlocks(5, 30, 4, 25)).toBe(48);
    // 10 days × 100 min = 16.7 h: between 15 and 20 h, so every day gets its set (40 blocks).
    expect(studyGoalBlocks(5, 10, 4, 25)).toBe(40);
  });

  it('plans the minimum when there are too few days (the scheduler adds sets to reach it)', () => {
    // 3 days × 100 min = 5 h < 15 h: still plans 15 h (36 blocks).
    expect(studyGoalBlocks(5, 3, 4, 25)).toBe(36);
    expect(studyGoalBlocks(1, 1, 4, 25)).toBe(8); // Low: 3 h minimum
  });

  it('follows the user\'s block length and count', () => {
    expect(studyGoalBlocks(3, 30, 2, 50)).toBe(15); // Medium max 12 h = 720 min / 50
  });
});
