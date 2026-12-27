import { User } from '../types/auth';

export type ActivityActionType =
  | 'login'
  | 'logout'
  | 'exam_generate'
  | 'exam_save'
  | 'exam_share'
  | 'exam_delete'
  | 'exam_rename'
  | 'theory_generate'
  | 'password_change'
  | 'tab_visit';

export function logTeacherActivity(
  user: User | null | undefined,
  action: ActivityActionType,
  detail: string,
  keepalive = false
): void {
  if (!user || user.role !== 'teacher' || !user.id) return;
  const payload = JSON.stringify({
    userId: user.id,
    action,
    detail: String(detail || '').trim().slice(0, 300),
  });

  if (
    keepalive &&
    typeof navigator !== 'undefined' &&
    typeof navigator.sendBeacon === 'function'
  ) {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/admin/activity/log', blob);
      return;
    } catch {
      // Fallback to fetch below
    }
  }

  fetch('/api/admin/activity/log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive,
  }).catch(() => {});
}
