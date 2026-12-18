export const FOCUS_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;
export const ABSENCE_MS = 1500;

export function createStudyFlow(now = Date.now()) {
  return { phase: 'ready', remainingMs: FOCUS_MS, lastTick: now, absentSince: null, sprint: 1, focusElapsedMs: 0, breakReason: null };
}

export function advanceStudyFlow(flow, { now, present, ready }) {
  const next = { ...flow };
  const delta = Math.max(0, now - flow.lastTick);
  next.lastTick = now;
  if (!ready) return next;
  if (next.phase === 'ready') { if (present) next.phase = 'focus'; return next; }
  if (next.phase === 'focus') {
    next.absentSince = present ? null : (next.absentSince ?? now);
    if (!present && now - next.absentSince >= ABSENCE_MS) {
      next.phase = 'break'; next.remainingMs = BREAK_MS; next.breakReason = 'away'; next.absentSince = null; return next;
    }
    if (!present) return next;
    next.focusElapsedMs += delta;
    next.remainingMs = Math.max(0, next.remainingMs - delta);
    if (next.remainingMs === 0) { next.phase = 'break'; next.remainingMs = BREAK_MS; next.breakReason = 'completed'; }
    return next;
  }
  if (next.phase === 'break') {
    next.remainingMs = Math.max(0, next.remainingMs - delta);
    if (next.remainingMs === 0) next.phase = 'waiting';
    return next;
  }
  if (next.phase === 'waiting' && present) {
    next.phase = 'focus'; next.remainingMs = FOCUS_MS; next.focusElapsedMs = 0; next.breakReason = null; next.sprint += 1;
  }
  return next;
}

export function formatClock(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
