'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Mic, Flame, ArrowRight } from 'lucide-react';
import { PrismLight } from '@/components/prism/PrismLight';
import { EmptyState } from '@/components/states/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TRACK_ORDER, trackColor } from '@/lib/content/track-colors';
import { isDemoReport, listReports, type StoredReport } from '@/lib/storage/local-sessions';

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function computeStreakDays(reports: StoredReport[]): number {
  if (reports.length === 0) return 0;
  const days = new Set(reports.map((r) => toDayKey(new Date(r.createdAt))));
  const cursor = new Date();
  if (!days.has(toDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(toDayKey(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(toDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

const TRACK_NAMES: Record<string, string> = {
  behavioral: 'Behavioral',
  'general-hr': 'HR',
  'software-engineering': 'Coding',
  'system-design': 'System Design',
  consulting: 'Consulting',
};

export default function DashboardPage() {
  const [reports, setReports] = useState<StoredReport[]>([]);

  useEffect(() => {
    setReports(listReports());
  }, []);

  const recent5 = reports.slice(0, 5);
  const readinessScore =
    recent5.length > 0
      ? Math.round(recent5.reduce((sum, r) => sum + r.report.overallScore, 0) / recent5.length)
      : null;

  const trackScores = TRACK_ORDER.map(
    (track) => reports.find((r) => r.trackSlug === track)?.report.overallScore ?? null
  );

  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyCount = reports.filter((r) => new Date(r.createdAt).getTime() >= weekAgoMs).length;
  const streakDays = computeStreakDays(reports);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="display text-[clamp(2.25rem,4.4vw,3.75rem)] text-text">Dashboard</h1>
          <p className="text-sm text-text-muted">
            Your readiness, recent feedback reports, and next recommended practice.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/practice/new">
            Start mock session
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <PrismLight
        words={recent5.map((r) => `${r.role} ${r.trackSlug}`).join(' ') || 'Your first interview'}
        values={trackScores.map((score) => (score ?? 0) / 100)}
        labels={TRACK_ORDER.map((track, i) => ({
          name: TRACK_NAMES[track],
          reading: trackScores[i] === null ? '—' : String(trackScores[i]),
        }))}
        at={{ x: 0.46, y: 0.5, size: 1.1, most: 0.5 }}
        atNarrow={{ x: 0.3, y: 0.62, size: 0.72, most: 0.7 }}
        className="h-80 border border-border bg-surface p-5 sm:p-6"
      >
        <h2 className="relative max-w-[14ch] text-2xl font-semibold leading-tight text-text">
          Every track you practice opens its colour
        </h2>
      </PrismLight>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">Readiness Score</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="figure text-6xl leading-none text-text">
              {readinessScore !== null ? `${readinessScore}/100` : '—'}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              {readinessScore !== null
                ? `Based on last ${recent5.length} session${recent5.length === 1 ? '' : 's'}`
                : 'Complete your first mock to unlock'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">Weekly Goal</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="figure text-6xl leading-none text-text">{weeklyCount} / 3</p>
            <p className="mt-1 text-xs text-text-muted">Sessions this week</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">Streak</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-warning" />
            <p className="figure text-6xl leading-none text-text">{streakDays}d</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-2xl font-semibold text-text">Recent Reports</h2>
        {reports.length === 0 ? (
          <EmptyState
            light={false}
            title="No sessions completed yet"
            description="Run a 10-minute behavioral or role-specific mock to get your rubric breakdown and top 3 fixes."
            action={
              <Button asChild>
                <Link href="/app/practice/new">
                  <Mic className="h-4 w-4" />
                  Start your first mock
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {recent5.map((r) => (
              <Link key={r.id} href={`/app/reports/${r.id}`} className="block">
                <Card
                  className="border-l-8 transition-colors hover:border-text"
                  style={{ borderLeftColor: trackColor(r.trackSlug) }}
                >
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div>
                      <p className="font-medium text-text">
                        {r.role} · {r.trackSlug} ({r.level})
                      </p>
                      <p className="text-xs text-text-muted">
                        {new Date(r.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="figure text-lg font-semibold text-text">
                        {r.report.overallScore} / 100
                      </span>
                      <Badge variant={r.report.overallScore >= 70 ? 'success' : 'warning'}>
                        {isDemoReport(r) ? 'Demo estimate' : r.report.hireSignal}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
