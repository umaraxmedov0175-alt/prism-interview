let storageScope: string | null =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? null : 'demo';
export function setStorageScope(scope: string | null) {
  storageScope = scope;
}
function scopedKey(key: string) {
  if (!storageScope) throw new Error('Sign in before accessing saved data.');
  return `${key}:${storageScope}`;
}
function readArray<T>(key: string, valid: (item: unknown) => boolean): T[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(scopedKey(key)) ?? '[]');
    return Array.isArray(value) ? (value.filter(valid) as T[]) : [];
  } catch {
    return [];
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
function validSession(value: unknown) {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    typeof value.role === 'string' &&
    typeof value.trackSlug === 'string' &&
    Array.isArray(value.questionPlan) &&
    value.questionPlan.every(
      (q) =>
        record(q) &&
        typeof q.id === 'string' &&
        typeof q.text === 'string' &&
        Array.isArray(q.followUps)
    ) &&
    Array.isArray(value.turns) &&
    value.turns.every(
      (t) =>
        record(t) &&
        typeof t.text === 'string' &&
        (t.speaker === 'ai' || t.speaker === 'user') &&
        typeof t.startMs === 'number' &&
        typeof t.endMs === 'number'
    )
  );
}
function validReport(value: unknown) {
  if (!record(value) || typeof value.id !== 'string' || !record(value.deliveryMetrics))
    return false;
  return ReportSchema.safeParse(value.report).success;
}
import { DEMO_MODEL_VERSION } from '@/lib/ai/demo';
import { ReportSchema } from '@/lib/ai/schemas/report';
import type { SeedQuestion } from '@/lib/ai/question-bank';
import type { ReportOutput } from '@/lib/ai/schemas/report';
import type { DeliveryMetrics } from '@/lib/metrics/delivery';

export interface StoredTurn {
  speaker: 'ai' | 'user';
  text: string;
  startMs: number;
  endMs: number;
  speech?: { ms: number; words: number };
}

export interface StoredSession {
  id: string;
  trackSlug: string;
  formatSlug: string;
  level: string;
  role: string;
  companyName?: string;
  jobDescription?: string;
  durationMinutes: number;
  difficulty: 'warm-up' | 'realistic' | 'tough';
  persona: 'friendly' | 'neutral' | 'skeptical';
  interviewLanguage: string;
  questionPlan: SeedQuestion[];
  turns: StoredTurn[];
  /** Interview clock, kept so that a reload does not restart it. */
  elapsedMs?: number;
  finished?: boolean;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  sessionId: string;
  trackSlug: string;
  level: string;
  role: string;
  createdAt: string;
  modelVersion: string;
  promptVersion: string;
  report: ReportOutput;
  deliveryMetrics: DeliveryMetrics;
}

export function isDemoReport(report: Pick<StoredReport, 'modelVersion'>) {
  return report.modelVersion === DEMO_MODEL_VERSION;
}

export type PracticeKind = 'session' | 'report' | 'story' | 'plan' | 'saved_questions';
type ChangeListener = (kind: PracticeKind, id: string, change: 'saved' | 'deleted') => void;
let onChange: ChangeListener = () => {};
/** Lets account sync follow every write without the pages knowing about it. */
export function setChangeListener(listener: ChangeListener | null) {
  onChange = listener ?? (() => {});
}

/** Only the newest interviews and reports are kept. */
const MAX_KEPT = 50;

function saveNewest(key: string, kind: PracticeKind, items: Array<{ id: string }>, savedId: string) {
  localStorage.setItem(scopedKey(key), JSON.stringify(items.slice(0, MAX_KEPT)));
  onChange(kind, savedId, 'saved');
  items.slice(MAX_KEPT).forEach((item) => onChange(kind, item.id, 'deleted'));
}

const SESSIONS_KEY = 'prism_sessions_v1';
const REPORTS_KEY = 'prism_reports_v1';

export function saveSession(session: StoredSession) {
  if (typeof window === 'undefined') return;
  const all = listSessions().filter((s) => s.id !== session.id);
  all.unshift(session);
  saveNewest(SESSIONS_KEY, 'session', all, session.id);
}

export function getSession(id: string): StoredSession | null {
  return listSessions().find((s) => s.id === id) ?? null;
}

export function listSessions(): StoredSession[] {
  if (typeof window === 'undefined') return [];
  return readArray<StoredSession>(SESSIONS_KEY, validSession);
}

export function saveReport(report: StoredReport) {
  if (typeof window === 'undefined') return;
  const all = listReports().filter((r) => r.id !== report.id);
  all.unshift(report);
  saveNewest(REPORTS_KEY, 'report', all, report.id);
}

export function getReport(id: string): StoredReport | null {
  return listReports().find((r) => r.id === id) ?? null;
}

export function listReports(): StoredReport[] {
  if (typeof window === 'undefined') return [];
  return readArray<StoredReport>(REPORTS_KEY, validReport);
}

export interface StoredStory {
  id: string;
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  learning: string;
  metrics: string;
  competencies: string[];
  createdAt: string;
}

export interface InterviewPlanDay {
  day: number;
  date: string;
  focus: string;
  tasks: string[];
}

export interface StoredPlan {
  jobDescription: string;
  interviewDate: string;
  hoursPerDay: number;
  days: InterviewPlanDay[];
  updatedAt: string;
}

const STORIES_KEY = 'prism_stories_v1';
const PLAN_KEY = 'prism_plan_v1';
const SAVED_QS_KEY = 'prism_saved_questions_v1';

export function listStories(): StoredStory[] {
  if (typeof window === 'undefined') return [];
  return readArray<StoredStory>(
    STORIES_KEY,
    (v) =>
      record(v) &&
      typeof v.id === 'string' &&
      typeof v.title === 'string' &&
      Array.isArray(v.competencies)
  );
}

export function saveStory(story: StoredStory) {
  if (typeof window === 'undefined') return;
  const all = listStories().filter((s) => s.id !== story.id);
  all.unshift(story);
  localStorage.setItem(scopedKey(STORIES_KEY), JSON.stringify(all));
  onChange('story', story.id, 'saved');
}

export function deleteStory(id: string) {
  if (typeof window === 'undefined') return;
  const all = listStories().filter((s) => s.id !== id);
  localStorage.setItem(scopedKey(STORIES_KEY), JSON.stringify(all));
  onChange('story', id, 'deleted');
}

export function getSavedPlan(): StoredPlan | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(scopedKey(PLAN_KEY));
    const value = raw ? JSON.parse(raw) : null;
    return record(value) &&
      Array.isArray(value.days) &&
      value.days.every((d) => record(d) && Array.isArray(d.tasks))
      ? (value as unknown as StoredPlan)
      : null;
  } catch {
    return null;
  }
}

export function savePlan(plan: StoredPlan) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(scopedKey(PLAN_KEY), JSON.stringify(plan));
  onChange('plan', 'plan', 'saved');
}

export function getSavedQuestionIds(): string[] {
  if (typeof window === 'undefined') return [];
  return readArray<string>(SAVED_QS_KEY, (v) => typeof v === 'string');
}

export function toggleSavedQuestionId(id: string): string[] {
  const current = new Set(getSavedQuestionIds());
  if (current.has(id)) current.delete(id);
  else current.add(id);
  const next = Array.from(current);
  if (typeof window !== 'undefined') {
    localStorage.setItem(scopedKey(SAVED_QS_KEY), JSON.stringify(next));
    onChange('saved_questions', 'saved', 'saved');
  }
  return next;
}

/** Newest first, without repeats. */
export function listRecentQuestionIds(): string[] {
  const ids = listSessions().flatMap((s) => s.questionPlan.map((q) => q.id));
  return [...new Set(ids)].slice(0, 60);
}

export interface PracticeTarget {
  targetRole: string;
  level: string;
  companies: string[];
  interviewDate: string | null;
}

const TARGET_KEY = 'prism_target_v1';

export function getLocalPracticeTarget(): PracticeTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(scopedKey(TARGET_KEY)) ?? 'null');
    return record(value) &&
      typeof value.targetRole === 'string' &&
      typeof value.level === 'string' &&
      Array.isArray(value.companies)
      ? (value as unknown as PracticeTarget)
      : null;
  } catch {
    return null;
  }
}

export function saveLocalPracticeTarget(target: PracticeTarget) {
  localStorage.setItem(scopedKey(TARGET_KEY), JSON.stringify(target));
}

export function exportAllUserData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      sessions: listSessions(),
      reports: listReports(),
      stories: listStories(),
      plan: getSavedPlan(),
      savedQuestionIds: getSavedQuestionIds(),
      practiceTarget: getLocalPracticeTarget(),
    },
    null,
    2
  );
}

export function clearAllUserData() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(scopedKey(SESSIONS_KEY));
  localStorage.removeItem(scopedKey(REPORTS_KEY));
  localStorage.removeItem(scopedKey(STORIES_KEY));
  localStorage.removeItem(scopedKey(PLAN_KEY));
  localStorage.removeItem(scopedKey(SAVED_QS_KEY));
  localStorage.removeItem(scopedKey(TARGET_KEY));
}

export interface PracticeItem {
  kind: PracticeKind;
  id: string;
  data: unknown;
}

/** Everything that is synced with the account, as separate documents. */
export function listPracticeItems(): PracticeItem[] {
  const plan = getSavedPlan();
  const saved = getSavedQuestionIds();
  return [
    ...listSessions().map((data) => ({ kind: 'session' as const, id: data.id, data })),
    ...listReports().map((data) => ({ kind: 'report' as const, id: data.id, data })),
    ...listStories().map((data) => ({ kind: 'story' as const, id: data.id, data })),
    ...(plan ? [{ kind: 'plan' as const, id: 'plan', data: plan }] : []),
    ...(saved.length > 0 ? [{ kind: 'saved_questions' as const, id: 'saved', data: saved }] : []),
  ];
}

/** Replace the local copy with a merged one. Returns the items that were too old to keep. */
export function replacePracticeItems(items: PracticeItem[]): PracticeItem[] {
  const createdAt = (item: PracticeItem) =>
    record(item.data) && typeof item.data.createdAt === 'string' ? item.data.createdAt : '';
  const newest = (kind: PracticeKind) =>
    items
      .filter((item) => item.kind === kind)
      .sort((a, b) => createdAt(b).localeCompare(createdAt(a)));
  const write = (key: string, list: PracticeItem[]) =>
    localStorage.setItem(scopedKey(key), JSON.stringify(list.map((item) => item.data)));

  const sessions = newest('session');
  const reports = newest('report');
  write(SESSIONS_KEY, sessions.slice(0, MAX_KEPT));
  write(REPORTS_KEY, reports.slice(0, MAX_KEPT));
  write(STORIES_KEY, newest('story'));
  for (const [key, kind] of [
    [PLAN_KEY, 'plan'],
    [SAVED_QS_KEY, 'saved_questions'],
  ] as const) {
    const item = items.find((i) => i.kind === kind);
    if (item) localStorage.setItem(scopedKey(key), JSON.stringify(item.data));
    else localStorage.removeItem(scopedKey(key));
  }
  return [...sessions.slice(MAX_KEPT), ...reports.slice(MAX_KEPT)];
}
