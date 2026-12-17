// Removing a whole week from a strength program (issue #2253). Pure planning: the editor applies the result through
// the data layer (remove sessions, renumber later weeks, shrink `weeks`). Nothing here touches storage.

/** One session of the program as the editor sees it (the accessory block counts as a session of its week). */
export interface WeekRemovalSession {
  id: string;
  week: number; // 1…n
  exerciseCount: number;
  /** True when the athlete saved anything for this session's exercises (a log row exists). */
  hasLogs: boolean;
  /** The accessory/mobility block: removed with the week, but not counted as a training in the confirmation. */
  accessory?: boolean;
}

export interface WeekRemoval {
  /** Sessions (and so their exercises) that disappear with the week. */
  removeSessionIds: string[];
  /** Sessions of later weeks that move one week down, ascending by week. */
  renumber: { id: string; week: number }[];
  /** `weeks` of the program after the removal (never below 1). */
  weeks: number;
  /** Trainings in the week, without the accessory block. */
  sessionCount: number;
  exerciseCount: number;
  /** Any exercise of the week has an athlete log: the action is blocked (the coach archives the plan instead). */
  hasLogs: boolean;
  blocked: boolean;
}

/**
 * Plans the removal of `week`: which sessions go, which later sessions shift down so weeks stay 1…n without gaps,
 * the new `weeks` value and the numbers for the confirmation. A week that has logs is reported as `blocked`
 * (the plan still lists what would go, so the screen can explain).
 */
export function removeWeek(weeks: number, sessions: readonly WeekRemovalSession[], week: number): WeekRemoval {
  const inWeek = sessions.filter((s) => s.week === week);
  const hasLogs = inWeek.some((s) => s.hasLogs);
  const lastWeek = Math.max(weeks, ...sessions.map((s) => s.week));
  const exists = week >= 1 && week <= lastWeek;
  return {
    removeSessionIds: inWeek.map((s) => s.id),
    renumber: sessions.filter((s) => s.week > week).sort((a, b) => a.week - b.week).map((s) => ({ id: s.id, week: s.week - 1 })),
    weeks: exists ? Math.max(1, lastWeek - 1) : Math.max(1, weeks),
    sessionCount: inWeek.filter((s) => !s.accessory).length,
    exerciseCount: inWeek.reduce((sum, s) => sum + s.exerciseCount, 0),
    hasLogs,
    blocked: hasLogs || !exists,
  };
}
