export function readTimerSettings() {
  const defaults = { focus: 25, rest: 5, goal: '' };
  try {
    const saved = JSON.parse(localStorage.getItem('furai_plan'));
    if (!saved) return defaults;
    const { focus, rest, goal } = saved;
    if (![focus, rest].every((v) => Number.isInteger(+v) && v >= 1 && v <= 240)) return defaults;
    return { focus: +focus, rest: +rest, goal: goal > 0 && goal <= 24 ? +goal : '' };
  } catch {
    return defaults;
  }
}
