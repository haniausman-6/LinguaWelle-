import type { CEFRLevel } from '../types.ts';

export const ACTIVITY_LABELS = {
  dashboard: 'Home',
  curriculum: 'Learning path',
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  exercises: 'Practice exercises',
  'daily-adaptive': 'Daily adaptive practice',
  test: 'Practice tests',
  dialogue: 'Speaking',
  writing: 'Writing',
  reading: 'Reading',
  listening: 'Listening',
  revision: 'Mistake revision',
  progress: 'Learning progress',
} as const;

export type ActivityType = keyof typeof ACTIVITY_LABELS;
export type LastActivity = { activity: string; level: CEFRLevel; topicId?: string; title?: string };
export type Preferences = { level: CEFRLevel; lastActivity?: LastActivity };
const KEY = 'lw_preferences_v1';
const LEVELS = ['A1', 'A2', 'B1', 'B2'];

export function isActivity(value: string): value is ActivityType {
  return Object.prototype.hasOwnProperty.call(ACTIVITY_LABELS, value);
}

export function readPreferences(): Preferences {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      level: LEVELS.includes(data.level) ? data.level : 'A2',
      lastActivity: data.lastActivity && isActivity(data.lastActivity.activity) && LEVELS.includes(data.lastActivity.level)
        ? data.lastActivity : undefined,
    };
  } catch {
    return { level: 'A2' };
  }
}

export function savePreferences(data: Preferences) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Preferences are optional; learning data has its own storage. */ }
}

export function activityFromHash(): ActivityType {
  const value = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return isActivity(value) ? value : 'dashboard';
}


export function topicFromHash(): string | undefined {
  const search = window.location.hash.split('?')[1] || '';
  const topic = new URLSearchParams(search).get('topic');
  return topic && topic.length <= 180 ? topic : undefined;
}

export function activityHash(activity: ActivityType, topicId?: string): string {
  return `#/${activity}${topicId ? `?topic=${encodeURIComponent(topicId)}` : ''}`;
}
