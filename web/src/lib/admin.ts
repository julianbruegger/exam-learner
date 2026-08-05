// Client for the /admin/* PHP endpoints. All calls rely on the session cookie;
// the server enforces admin access and returns 401 (no session) or 403 (not an
// admin), which the UI turns into an "unauthorized" state.

export type AdminUser = {
  id: number
  username: string
  email: string | null
  emailVerified: boolean
  isAdmin: boolean
  createdAt: string
  loginCount: number
  lastLogin: string | null
  answersTotal: number
  answersCorrect: number
  answersIncorrect: number
  questionsSeen: number
  accuracy: number | null
}

export type LoginEvent = {
  created_at: string
  ip: string | null
  user_agent: string | null
}

export type CurvePoint = {
  day: string
  total: number
  correct: number
  accuracy: number | null
}

export type ExamBreakdown = {
  examCode: string
  seen: number
  correct: number
  incorrect: number
  flagged: number
  attempts: number
}

export type FailedQuestion = {
  examCode: string
  questionUrl: string
  fails: number
}

export type UserDetail = {
  user: {
    id: number
    username: string
    email: string | null
    emailVerified: boolean
    isAdmin: boolean
    createdAt: string
  }
  loginCount: number
  logins: LoginEvent[]
  learningCurve: CurvePoint[]
  exams: ExamBreakdown[]
  failedQuestions: FailedQuestion[]
}

export class AuthError extends Error {
  constructor(public status: number) {
    super(status === 403 ? 'Admin access required' : 'Not authenticated')
  }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', ...options })
  if (res.status === 401 || res.status === 403) throw new AuthError(res.status)
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `Admin API error: ${res.status}`)
  }
  return res.json()
}

export async function fetchMe(): Promise<{ username: string; isAdmin: boolean }> {
  return api('/auth/me.php')
}

export async function fetchUsers(): Promise<AdminUser[]> {
  const data = await api<{ users: AdminUser[] }>('/admin/users.php')
  return data.users
}

export async function fetchUserDetail(id: number): Promise<UserDetail> {
  return api<UserDetail>(`/admin/user.php?id=${id}`)
}

export async function setUserRole(userId: number, isAdmin: boolean): Promise<void> {
  await api('/admin/set-role.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, isAdmin }),
  })
}
