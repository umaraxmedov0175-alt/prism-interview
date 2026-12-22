'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { MVP_TRACKS } from '@/lib/ai/question-bank';
import { questionCount } from '@/lib/ai/question-planner';
import { listRecentQuestionIds, saveSession } from '@/lib/storage/local-sessions';
import { loadPracticeTarget } from '@/lib/storage/practice-target';
import { PrismLight } from '@/components/prism/PrismLight';
import { trackLight } from '@/lib/content/track-colors';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function NewPracticePage() {
  const router = useRouter();
  const [trackSlug, setTrackSlug] = useState('behavioral');
  const [formatSlug, setFormatSlug] = useState('one-on-one-video');
  const [level, setLevel] = useState('mid');
  const [role, setRole] = useState('Software Engineer');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [difficulty, setDifficulty] = useState<'warm-up' | 'realistic' | 'tough'>('realistic');
  const [persona, setPersona] = useState<'friendly' | 'neutral' | 'skeptical'>('neutral');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const editedRef = useRef(false);

  useEffect(() => {
    void loadPracticeTarget().then((target) => {
      if (!target || editedRef.current) return;
      setRole(target.targetRole);
      setLevel(target.level);
      setCompanyName(target.companies[0] ?? '');
    });
  }, []);

  // Two minutes per answer is too short for coding, design and case questions.
  const oneWayAvailable = trackSlug === 'behavioral' || trackSlug === 'general-hr';

  function handleTrackChange(next: string) {
    setTrackSlug(next);
    if (next !== 'behavioral' && next !== 'general-hr' && formatSlug === 'one-way-recorded') {
      setFormatSlug('one-on-one-video');
    }
  }

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackSlug,
          formatSlug,
          level,
          role,
          companyName: companyName || undefined,
          jobDescription: jobDescription || undefined,
          durationMinutes,
          difficulty,
          persona,
          recentQuestionIds: listRecentQuestionIds(),
          interviewLanguage: 'en',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create session');

      saveSession({
        ...data,
        turns: [],
      });

      router.push(`/app/practice/${data.id}/check`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-[clamp(2.25rem,4.4vw,3.75rem)] text-text">
          New Mock Interview
        </h1>
        <p className="text-sm text-text-muted">
          Choose what to practice. Your role and level come from{' '}
          <Link href="/onboarding" className="text-primary underline">
            your practice target
          </Link>
          .
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
        <form onSubmit={handleStart} onChange={() => (editedRef.current = true)}>
          <Card>
            <CardHeader>
              <CardTitle as="h2" className="text-base">
                Session Setup
              </CardTitle>
              <CardDescription>
                Each interview picks questions you have not had recently and grades them with a
                fixed rubric.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="track" className="block text-xs font-medium text-text">
                    Track
                  </label>
                  <select
                    id="track"
                    value={trackSlug}
                    onChange={(e) => handleTrackChange(e.target.value)}
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    {MVP_TRACKS.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="format" className="block text-xs font-medium text-text">
                    Format
                  </label>
                  <select
                    id="format"
                    value={formatSlug}
                    onChange={(e) => setFormatSlug(e.target.value)}
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    <option value="one-on-one-video">One interviewer</option>
                    <option value="panel">Panel (3 interviewers)</option>
                    {oneWayAvailable && (
                      <option value="one-way-recorded">
                        One-way (30s to think, 2 min to answer)
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="role" className="block text-xs font-medium text-text">
                    Target Role
                  </label>
                  <input
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    required
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="level" className="block text-xs font-medium text-text">
                    Seniority Level
                  </label>
                  <select
                    id="level"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    <option value="intern">Intern</option>
                    <option value="junior">Junior</option>
                    <option value="mid">Mid-level</option>
                    <option value="senior">Senior</option>
                    <option value="staff_lead">Staff / Lead</option>
                    <option value="manager">Manager</option>
                    <option value="executive">Executive</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <label htmlFor="duration" className="block text-xs font-medium text-text">
                    Length
                  </label>
                  <select
                    id="duration"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    {[10, 20, 30].map((minutes) => {
                      const count = questionCount(trackSlug, minutes);
                      return (
                        <option key={minutes} value={minutes}>
                          {minutes} min ({count} {count === 1 ? 'question' : 'questions'})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="difficulty" className="block text-xs font-medium text-text">
                    Difficulty
                  </label>
                  <select
                    id="difficulty"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'warm-up' | 'realistic' | 'tough')
                    }
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    <option value="warm-up">Warm-up</option>
                    <option value="realistic">Realistic</option>
                    <option value="tough">Tough</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="persona" className="block text-xs font-medium text-text">
                    Persona
                  </label>
                  <select
                    id="persona"
                    value={persona}
                    onChange={(e) =>
                      setPersona(e.target.value as 'friendly' | 'neutral' | 'skeptical')
                    }
                    className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                  >
                    <option value="friendly">Friendly</option>
                    <option value="neutral">Neutral</option>
                    <option value="skeptical">Skeptical</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="company" className="block text-xs font-medium text-text">
                  Target Company (optional)
                </label>
                <input
                  id="company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Stripe, Linear"
                  className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="jd" className="block text-xs font-medium text-text">
                  Job Description (optional)
                </label>
                <textarea
                  id="jd"
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the main responsibilities to get questions that fit the job..."
                  className="w-full border border-border bg-bg p-3 text-sm text-text"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs text-danger">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? 'Building question plan...' : 'Start interview room'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </form>
        {/* The track sets the colour, and what you write shapes the light that goes in. */}
        <PrismLight
          words={[role, level, companyName, jobDescription].join(' ')}
          values={trackLight(trackSlug)}
          at={{ x: 0.44, y: 0.45, size: 0.9, most: 1.1 }}
          className="order-first h-44 border border-border bg-surface xl:order-none xl:h-auto xl:min-h-[420px]"
        />
      </div>
    </div>
  );
}
