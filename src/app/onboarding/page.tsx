'use client';

import { useEffect, useState } from 'react';
import { loadPracticeTarget, savePracticeTarget } from '@/lib/storage/practice-target';
import { supabaseConfigured } from '@/lib/supabase/config';
import { safeReturnPath } from '@/lib/supabase/redirect';
import { useRouter } from 'next/navigation';
import { LightPage } from '@/components/prism/LightPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const LEVELS = [
  { id: 'intern', label: 'Intern' },
  { id: 'junior', label: 'Junior' },
  { id: 'mid', label: 'Mid-level' },
  { id: 'senior', label: 'Senior' },
  { id: 'staff_lead', label: 'Staff / Lead' },
  { id: 'manager', label: 'Manager' },
  { id: 'executive', label: 'Executive' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [level, setLevel] = useState('mid');
  const [companies, setCompanies] = useState('');
  const [interviewDate, setInterviewDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // People who come back here see what they chose before.
  useEffect(() => {
    void loadPracticeTarget().then((target) => {
      if (!target) return;
      setTargetRole(target.targetRole);
      setLevel(target.level);
      setCompanies(target.companies.join(', '));
      setInterviewDate(target.interviewDate ?? '');
    });
  }, []);

  async function handleFinish() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await savePracticeTarget({
        targetRole: targetRole.trim() || 'Software Engineer',
        level,
        companies: companies
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        interviewDate: interviewDate || null,
      });
      router.push(safeReturnPath(new URLSearchParams(window.location.search).get('next')));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
      setSaving(false);
    }
  }

  // Skipping must always work, even when the profile cannot be saved.
  async function handleSkip() {
    if (saving) return;
    setSaving(true);
    if (supabaseConfigured) {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skip: true }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => null);
    }
    router.push(safeReturnPath(new URLSearchParams(window.location.search).get('next')));
  }

  return (
    <LightPage
      words={[targetRole, level, companies, interviewDate].join(' ')}
      // Each step lets more of the light out.
      values={[0, 1, 2, 3, 4].map((colour) => (colour <= step ? 1 : 0))}
    >
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Step {step} of 4</span>
            <button
              type="button"
              onClick={handleSkip}
              disabled={saving}
              className="hover:text-text"
            >
              Skip to dashboard
            </button>
          </div>
          <CardTitle as="h1" className="display pt-2 text-4xl">
            Set up your practice target
          </CardTitle>
          <CardDescription>
            New mock interviews start with these answers. You can change them each time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          {step === 1 && (
            <div className="space-y-2">
              <label htmlFor="targetRole" className="block text-sm font-medium text-text">
                Target role
              </label>
              <input
                id="targetRole"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Software Engineer, Product Manager, Consultant"
                className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-text">Seniority level</p>
              <div className="grid grid-cols-2 gap-2">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setLevel(lvl.id)}
                    className={`border px-3 py-2 text-left text-sm transition-colors ${
                      level === lvl.id
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border bg-bg text-text hover:border-primary/40'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2">
              <label htmlFor="companies" className="block text-sm font-medium text-text">
                Target companies (optional)
              </label>
              <input
                id="companies"
                value={companies}
                onChange={(e) => setCompanies(e.target.value)}
                placeholder="e.g. Stripe, Linear, McKinsey"
                className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2">
              <label htmlFor="interviewDate" className="block text-sm font-medium text-text">
                Next interview date (optional)
              </label>
              <input
                id="interviewDate"
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
            >
              Back
            </Button>
            {step < 4 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                Continue
              </Button>
            ) : (
              <Button type="button" onClick={handleFinish} disabled={saving}>
                Finish setup
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </LightPage>
  );
}
