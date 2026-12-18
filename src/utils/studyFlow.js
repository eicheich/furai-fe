export const FOCUS_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;
export const ABSENCE_MS = 1500;

export function createStudyFlow(now = Date.now(), focusMs = FOCUS_MS, breakMs = BREAK_MS) {
  return {
    phase: 'ready',
    focusMs,
    breakMs,
    remainingMs: focusMs,
    lastTick: now,
    absentSince: null,
    sprint: 1,
    focusElapsedMs: 0,
    breakReason: null,
  };
}

export function advanceStudyFlow(flow, { now, present, ready }) {
  const next = { ...flow };
  const delta = Math.max(0, now - flow.lastTick);
  next.lastTick = now;
  if (!ready) return next;
  if (next.phase === 'ready') {
    if (present) next.phase = 'focus';
    return next;
  }
  if (next.phase === 'focus') {
    next.absentSince = present ? null : (next.absentSince ?? now);
    if (!present && now - next.absentSince >= ABSENCE_MS) {
      next.phase = 'break';
      next.remainingMs = next.breakMs;
      next.breakReason = 'away';
      next.absentSince = null;
      return next;
    }
    if (!present) return next;
    next.focusElapsedMs += Math.min(delta, next.remainingMs);
    next.remainingMs = Math.max(0, next.remainingMs - delta);
    if (next.remainingMs === 0) {
      next.phase = 'break';
      next.remainingMs = next.breakMs;
      next.breakReason = 'completed';
    }
    return next;
  }
  if (next.breakReason === 'away' && present) {
    next.phase = 'focus';
    next.remainingMs = next.focusMs - next.focusElapsedMs;
    next.breakReason = null;
    return next;
  }
  if (next.phase === 'break') {
    next.remainingMs = Math.max(0, next.remainingMs - delta);
    if (next.remainingMs > 0) return next;
    next.phase = 'waiting';
  }
  if (next.phase === 'waiting' && present) {
    next.phase = 'focus';
    next.remainingMs = next.focusMs;
    next.focusElapsedMs = 0;
    next.breakReason = null;
    next.sprint += 1;
  }
  return next;
}

export function formatClock(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
