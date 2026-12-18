async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

export const getSessionUser = () => request('/api/auth');
export const logoutSession = () => request('/api/auth', { method: 'DELETE' });
export const authenticate = (mode, values) => request('/api/auth', {
  method: 'POST', body: JSON.stringify({ mode, ...values }),
});
export const syncUserToDb = (values) => request('/api/profile', {
  method: 'PATCH', body: JSON.stringify(values),
});
export const getUserSummaryStatsFromDb = () => request('/api/stats');
export const getUserPreferencesFromDb = () => request('/api/preferences');
export const saveUserPreferencesToDb = (_userId, values) => request('/api/preferences', {
  method: 'PUT', body: JSON.stringify(values),
});
export const saveCalibrationToDb = (values) => request('/api/calibrations', {
  method: 'POST', body: JSON.stringify(values),
});
export const saveStudySessionToDb = (values) => request('/api/study-sessions', {
  method: 'POST', body: JSON.stringify(values),
});
export const resetUserData = () => request('/api/data', { method: 'DELETE' });
