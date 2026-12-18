export function dayKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

// Assign a saved interval to its local finish date, matching History.
export function weekSummary(rows, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    return { date, seconds: 0, count: 0 };
  });
  for (const row of rows) {
    const day = days.find((item) => dayKey(item.date) === dayKey(new Date(row.created_at)));
    if (!day || !row.actual_duration_sec) continue;
    day.seconds += row.actual_duration_sec;
    if (row.status === 'completed') day.count++;
  }
  return days;
}

export function restoreFocus(snapshot, now) {
  if (!snapshot || now - snapshot.savedAt > 86400000 || !snapshot.plan || !snapshot.stats) return null;
  const f = snapshot.flow;
  if (
    !f ||
    !(f.focusElapsedMs >= 1000 && f.focusElapsedMs < f.focusMs) ||
    f.focusMs !== snapshot.plan.focus * 60000 ||
    f.breakMs !== snapshot.plan.rest * 60000
  )
    return null;
  return {
    ...snapshot,
    flow: {
      ...f,
      phase: 'ready',
      remainingMs: f.focusMs - f.focusElapsedMs,
      breakReason: null,
      absentSince: null,
      lastTick: now,
    },
  };
}
