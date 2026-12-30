import { apiFetch } from './http.js';

export const STORAGE_KEY = 'lingua-progress-v1';

export const initialProgress = {
  xp: 0,
  streak: 0,
  lastStudyDate: null,
  studyDays: [],
  studyMinutes: 0,
  dailyMinutes: {},
  dailyGoal: 20,
  level: 'A1',
  completedUnits: [],
  unitScores: {},
  learnedWords: [],
  reviews: {},
  placementLevel: null,
  placementCompleted: false,
  scores: [],
};

export async function loadRemoteProgress() {
  const { progress } = await apiFetch('/api/progress', { method: 'GET' });
  return progress && typeof progress === 'object' && !Array.isArray(progress)
    ? { ...initialProgress, ...progress }
    : null;
}

export async function saveRemoteProgress(progress) {
  await apiFetch('/api/progress', {
    method: 'PUT',
    body: JSON.stringify({ progress }),
  });
}

export function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ...initialProgress };
    }
    return { ...initialProgress, ...raw };
  } catch {
    return { ...initialProgress };
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addStudy(progress, minutes = 1) {
  const today = dayKey();
  const dailyMinutes = {
    ...(progress.dailyMinutes || {}),
    [today]: (progress.dailyMinutes?.[today] || 0) + minutes,
  };

  if (progress.lastStudyDate === today) {
    return {
      ...progress,
      studyMinutes: progress.studyMinutes + minutes,
      dailyMinutes,
    };
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = progress.lastStudyDate === dayKey(yesterday) ? progress.streak + 1 : 1;

  return {
    ...progress,
    studyMinutes: progress.studyMinutes + minutes,
    dailyMinutes,
    streak,
    lastStudyDate: today,
    studyDays: [...new Set([...(progress.studyDays || []), today])],
  };
}

export function eligibleUnit(level, unit, progress) {
  const index = level.units.findIndex((item) => item.id === unit.id);
  if (index <= 0) return true;
  return (progress.unitScores?.[level.units[index - 1].id] || 0) >= 70;
}

export function reviewInterval(quality, previousInterval = 0, repetitions = 0) {
  if (quality < 3) return { interval: 1, repetitions: 0 };
  if (repetitions === 0) return { interval: 1, repetitions: 1 };
  if (repetitions === 1) return { interval: 3, repetitions: 2 };
  return {
    interval: Math.max(4, Math.round(previousInterval * 2.2)),
    repetitions: repetitions + 1,
  };
}
