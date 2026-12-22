'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Mic } from 'lucide-react';
import { EmptyState } from '@/components/states/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { trackColor } from '@/lib/content/track-colors';
import { isDemoReport, listReports, type StoredReport } from '@/lib/storage/local-sessions';

export default function ReportsListPage() {
  const [reports, setReports] = useState<StoredReport[]>([]);

  useEffect(() => {
    setReports(listReports());
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="display text-[clamp(2.25rem,4.4vw,3.75rem)] text-text">
            Feedback Reports
          </h1>
          <p className="text-sm text-text-muted">
            Review rubric scores, transcript quotes, and top fixes from your sessions.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/practice/new">New mock</Link>
        </Button>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No reports yet"
          description="Complete a mock interview to generate your first rubric and delivery report."
          action={
            <Button asChild>
              <Link href="/app/practice/new">
                <Mic className="h-4 w-4" />
                Start mock session
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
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
  );
}
