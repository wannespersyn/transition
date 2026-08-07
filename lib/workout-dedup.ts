import type { WorkoutRow } from "@/lib/parser";

// Strava/Garmin duplicate handling (build plan §7). Flags likely-duplicate
// pairs so the UI can ask the user to confirm/dismiss — never drops a
// workout automatically.

export type WorkoutWithDuplicateFlag = WorkoutRow & {
  pendingDuplicatePairKey?: string;
};

const CANDIDATE_WINDOW_MINUTES = 5;
const DURATION_TOLERANCE = 0.1; // 10%

function naturalKey(workout: WorkoutRow): string {
  return [
    workout.activity_type,
    workout.start_date,
    workout.source,
    workout.duration_min ?? "",
    workout.distance_km ?? "",
    workout.energy_kcal ?? "",
  ].join("|");
}

export function pairKeyFor(a: WorkoutRow, b: WorkoutRow): string {
  const [first, second] = [naturalKey(a), naturalKey(b)].sort((x, y) => x.localeCompare(y));
  return `${first}::${second}`;
}

function isCandidatePair(a: WorkoutRow, b: WorkoutRow): boolean {
  if (a.activity_type !== b.activity_type) return false;
  if (a.duration_min === null || b.duration_min === null) return false;

  const diffMinutes =
    Math.abs(Date.parse(a.start_date) - Date.parse(b.start_date)) / 60_000;
  if (diffMinutes >= CANDIDATE_WINDOW_MINUTES) return false;

  const maxDuration = Math.max(a.duration_min, b.duration_min);
  if (maxDuration === 0) return false;
  const durationDiffRatio = Math.abs(a.duration_min - b.duration_min) / maxDuration;

  return durationDiffRatio < DURATION_TOLERANCE;
}

// Deterministic pick of which half of a confirmed-duplicate pair to keep:
// the longer recording, tie-broken by source name.
function pickPrimary(a: WorkoutRow, b: WorkoutRow): WorkoutRow {
  const durationA = a.duration_min ?? 0;
  const durationB = b.duration_min ?? 0;
  if (durationA !== durationB) return durationA > durationB ? a : b;
  return a.source <= b.source ? a : b;
}

type ScanState = {
  hidden: Set<number>;
  alreadyPaired: Set<number>;
  pendingPairKeyByIndex: Map<number, string>;
};

function applyPairDecision(
  i: number,
  j: number,
  workouts: WorkoutRow[],
  decisions: Map<string, "duplicate" | "distinct">,
  state: ScanState
) {
  const pairKey = pairKeyFor(workouts[i], workouts[j]);
  const decision = decisions.get(pairKey);

  if (decision === "duplicate") {
    const primary = pickPrimary(workouts[i], workouts[j]);
    state.hidden.add(primary === workouts[i] ? j : i);
  } else if (decision !== "distinct") {
    // No decision yet — flag both halves as a pending pair for the UI.
    state.pendingPairKeyByIndex.set(i, pairKey);
    state.pendingPairKeyByIndex.set(j, pairKey);
  }
  // decision === "distinct": reviewed and confirmed not a duplicate — never flag again.
}

// Finds the first not-yet-paired workout within the time window of anchor
// `i` and resolves that pair. Workouts are sorted start_date descending, so
// the inner scan can stop as soon as the gap exceeds the window.
function pairAnchor(
  i: number,
  workouts: WorkoutRow[],
  decisions: Map<string, "duplicate" | "distinct">,
  state: ScanState
) {
  for (let j = i + 1; j < workouts.length; j++) {
    if (state.hidden.has(j) || state.alreadyPaired.has(j)) continue;

    const diffMinutes =
      Math.abs(Date.parse(workouts[i].start_date) - Date.parse(workouts[j].start_date)) / 60_000;
    if (diffMinutes >= CANDIDATE_WINDOW_MINUTES) return; // sorted desc — only grows from here

    if (!isCandidatePair(workouts[i], workouts[j])) continue;

    applyPairDecision(i, j, workouts, decisions, state);
    state.alreadyPaired.add(i);
    state.alreadyPaired.add(j);
    return;
  }
}

function buildResult(workouts: WorkoutRow[], state: ScanState): WorkoutWithDuplicateFlag[] {
  const result: WorkoutWithDuplicateFlag[] = [];
  for (let index = 0; index < workouts.length; index++) {
    if (state.hidden.has(index)) continue;
    const pendingDuplicatePairKey = state.pendingPairKeyByIndex.get(index);
    result.push(
      pendingDuplicatePairKey ? { ...workouts[index], pendingDuplicatePairKey } : workouts[index]
    );
  }
  return result;
}

/**
 * `workouts` must be sorted by start_date descending (as returned by the
 * dashboard query) so the candidate scan can stop early per anchor.
 *
 * `decisions` maps pairKey -> 'duplicate' (confirmed — hide the redundant
 * half) | 'distinct' (dismissed — stop flagging this pair).
 */
export function applyDuplicateDecisions(
  workouts: WorkoutRow[],
  decisions: Map<string, "duplicate" | "distinct">
): WorkoutWithDuplicateFlag[] {
  const state: ScanState = {
    hidden: new Set(),
    alreadyPaired: new Set(),
    pendingPairKeyByIndex: new Map(),
  };

  for (let i = 0; i < workouts.length; i++) {
    if (state.hidden.has(i) || state.alreadyPaired.has(i)) continue;
    pairAnchor(i, workouts, decisions, state);
  }

  return buildResult(workouts, state);
}
