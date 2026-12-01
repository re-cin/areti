import { create } from 'zustand';
import type { BriefEvent, ExpressionId, SessionState } from '@/features/pet';

/** Max length of the ghost's name (spec 9: free text with a length limit). */
export const PET_NAME_MAX = 16;

/**
 * Live, in-memory ghost state that isn't in the database.
 * Everything else (EXP, level, momentum, goal, exams, name) is read from SQLite in usePetView.
 */
type PetLiveState = {
  /** What the Pomodoro timer is doing. The timer should call setSession when it changes. */
  session: SessionState;
  /** A brief expression playing right now (memory flash, goal celebration). */
  brief: BriefEvent | null;
  /** Tap counter used to rotate dialogue lines. */
  talkIndex: number;
  /** An expression tapped in the Expressions list, shown for a few seconds (null = the real mood). */
  preview: ExpressionId | null;
  setSession: (session: SessionState) => void;
  playBrief: (brief: BriefEvent) => void;
  endBrief: () => void;
  talk: () => void;
  /** Tap a tile to preview it; tap it again to go back to the real mood. */
  togglePreview: (id: ExpressionId) => void;
  /** Plays a tapped expression for PREVIEW_MS, then the ghost goes back to its real mood. */
  previewFor: (id: ExpressionId) => void;
};

/** How long a tapped expression plays before the ghost returns to its real mood. */
export const PREVIEW_MS = 3000;
let previewTimer: ReturnType<typeof setTimeout> | null = null;

export const usePetStore = create<PetLiveState>((set) => ({
  session: 'idle',
  brief: null,
  talkIndex: 0,
  preview: null,
  setSession: (session) => set({ session }),
  playBrief: (brief) => set({ brief }),
  endBrief: () => set({ brief: null }),
  talk: () => set((s) => ({ talkIndex: s.talkIndex + 1 })),
  togglePreview: (id) => set((s) => ({ preview: s.preview === id ? null : id, talkIndex: 0 })),
  previewFor: (id) => {
    if (previewTimer) clearTimeout(previewTimer);
    set({ preview: id, talkIndex: 0 });
    previewTimer = setTimeout(() => {
      previewTimer = null;
      set({ preview: null, talkIndex: 0 });
    }, PREVIEW_MS);
  },
}));

/** Tapping an unlocked expression in the Expressions list plays it for 3 seconds. */
export const EXPRESSION_PREVIEW = true;
