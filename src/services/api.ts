import {
  CourseOption,
  StudyPartner,
  StudyProfileSetup,
  StudyRequestDraft,
  StudySessionRecord,
} from '../types/study';

// Always routes directly to the built-in Express + MongoDB API at /api/*.
// (The legacy PHP/MySQL backend in /backend-php/ is kept for reference only.)
const API_BASE = '/api';

// Keep auth token strictly in memory (never localStorage / sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function hasAuthToken(): boolean {
  return authToken !== null;
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  const url = `${API_BASE}/${path.replace(/^\/+/, '')}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error: 'Database API is unreachable. Check that the server is running.',
      };
    }

    const payload = await res.json();
    if (!res.ok || payload.ok === false) {
      return {
        ok: false,
        error: payload.error || `Request failed (${res.status}).`,
      };
    }
    return { ok: true, data: payload as T };
  } catch {
    return {
      ok: false,
      error: 'Could not reach the server. Please verify your connection.',
    };
  }
}

export interface AuthUserPayload {
  id: number;
  slug: string;
  fullName: string;
  email: string;
  year: string;
  major: string;
  semester: string;
  degreeProgram: string;
  bioShort: string;
  quote: string;
  intent: StudyProfileSetup['intent'];
  locationMode: StudyProfileSetup['locationMode'];
  goals: string[];
  profileCompleted: boolean;
  courses: Array<{ code: string; name: string; needsHelp: string; canHelp: string }>;
  availability: Array<{
    dayShort: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';
    slotKey: 'morning' | 'afternoon';
  }>;
}

export async function apiCheckHealth() {
  return apiRequest<{
    ok: true;
    connected: boolean;
    database: string;
    collections: { users: number; courses: number; study_sessions: number };
  }>('health');
}

export async function apiRegister(body: {
  fullName: string;
  email: string;
  password: string;
}) {
  return apiRequest<{ ok: true; token: string; user: AuthUserPayload }>(
    'auth/register',
    { method: 'POST', body: JSON.stringify(body) }
  );
}

export async function apiLogin(body: { email: string; password: string }) {
  return apiRequest<{ ok: true; token: string; user: AuthUserPayload }>(
    'auth/login',
    { method: 'POST', body: JSON.stringify(body) }
  );
}

export async function apiLogout() {
  const res = await apiRequest<{ ok: true }>('auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  authToken = null;
  return res;
}

export async function apiFetchCourses() {
  return apiRequest<{ ok: true; courses: CourseOption[]; topics: string[] }>(
    'courses'
  );
}

export async function apiCreateCourse(body: {
  code: string;
  name: string;
  topics: string[];
}) {
  return apiRequest<{ ok: true; course: CourseOption }>('courses', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function apiSaveProfile(profile: StudyProfileSetup) {
  return apiRequest<{ ok: true; user: AuthUserPayload }>('profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

export async function apiFetchPartners() {
  return apiRequest<{ ok: true; total: number; partners: StudyPartner[] }>(
    'partners'
  );
}

export async function apiFetchSessions() {
  return apiRequest<{
    ok: true;
    incoming: StudySessionRecord[];
    sent: StudySessionRecord[];
    upcoming: StudySessionRecord[];
    history: StudySessionRecord[];
  }>('sessions');
}

export async function apiCreateSession(
  draft: StudyRequestDraft & { durationMinutes: number }
) {
  return apiRequest<{ ok: true; session: StudySessionRecord }>('sessions', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
}

export async function apiUpdateSession(payload: {
  id: number;
  action: 'accept' | 'decline' | 'reschedule' | 'complete';
  date?: string;
  startTime?: string;
  endTime?: string;
  locationDetail?: string;
}) {
  return apiRequest<{ ok: true; session: StudySessionRecord }>(
    `sessions/${encodeURIComponent(String(payload.id))}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function apiCancelSession(id: number) {
  return apiRequest<{ ok: true }>(
    `sessions/${encodeURIComponent(String(id))}`,
    { method: 'DELETE' }
  );
}
