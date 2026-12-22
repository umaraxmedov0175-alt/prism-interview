'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Mic, MicOff, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import { InterviewerOrb } from '@/components/interview/InterviewerOrb';
import { LiveCaption } from '@/components/interview/LiveCaption';
import { MicBadge } from '@/components/interview/MicBadge';
import { SessionTimer } from '@/components/interview/SessionTimer';
import { TranscriptLine } from '@/components/interview/TranscriptLine';
import { CaseRoom } from '@/components/rooms/CaseRoom';
import { CodingRoom } from '@/components/rooms/CodingRoom';
import { WhiteboardRoom } from '@/components/rooms/WhiteboardRoom';
import { ErrorState } from '@/components/states/ErrorState';
import { PageSkeleton } from '@/components/states/PageSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { casesForQuestions } from '@/lib/ai/cases';
import {
  cleanReply,
  isClosingReply,
  ONE_WAY_ANSWER_SEC,
  ONE_WAY_PREP_SEC,
  PANEL,
  splitPanelSpeaker,
  withSnapshot,
} from '@/lib/interview/room';
import { useSpeechInput } from '@/lib/interview/use-speech-input';
import {
  getSession,
  saveReport,
  saveSession,
  type StoredSession,
  type StoredTurn,
} from '@/lib/storage/local-sessions';

type OneWayStage = { phase: 'prep' | 'answer'; endsAtMs: number };

export default function LiveInterviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [turns, setTurns] = useState<StoredTurn[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [ending, setEnding] = useState(false);
  const [finished, setFinished] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [captionsVisible, setCaptionsVisible] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [stage, setStage] = useState<OneWayStage | null>(null);
  const [error, setError] = useState('');

  // Interview clock: time before the last (re)start, plus time since then.
  const clockRef = useRef<{ base: number; since: number | null }>({ base: 0, since: null });
  const turnStartRef = useRef(0);
  // Timer ticks can run before React re-renders, so they read the stage from here.
  const stageRef = useRef<OneWayStage | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);

  const interruptAiSpeech = useCallback(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setAiSpeaking(false);
  }, []);

  const speech = useSpeechInput({
    onText: setInput,
    onSpeechStart: interruptAiSpeech,
    onError: setError,
  });

  const isOneWay = session?.formatSlug === 'one-way-recorded';
  const lastTurn = turns[turns.length - 1];
  // The interviewer still owes a reply, for example after an error or a reload.
  const replyMissing = !streaming && !finished && !loading && lastTurn?.speaker !== 'ai';
  const canAnswer =
    !paused && !streaming && !ending && !finished && !replyMissing && stage?.phase !== 'prep';

  function clockMs() {
    const { base, since } = clockRef.current;
    return base + (since === null ? 0 : Date.now() - since);
  }

  function changeStage(next: OneWayStage | null) {
    stageRef.current = next;
    setStage(next);
  }

  function persist(active: StoredSession, nextTurns: StoredTurn[], done = false) {
    saveSession({ ...active, turns: nextTurns, elapsedMs: clockMs(), finished: done });
  }

  useEffect(() => {
    const loaded = getSession(params.id);
    setSession(loaded);
    if (loaded) {
      clockRef.current = { base: loaded.elapsedMs ?? 0, since: Date.now() };
      setElapsedSec(Math.floor((loaded.elapsedMs ?? 0) / 1000));
      turnStartRef.current = clockMs();
      setTurns(loaded.turns);
      setFinished(Boolean(loaded.finished));
      if (loaded.turns.length === 0) void requestAiReply(loaded, []);
      else if (!loaded.finished) beginOneWayStage(loaded, loaded.turns);
    }
    setLoading(false);

    return () => {
      requestRef.current?.abort();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  function beginOneWayStage(active: StoredSession, currentTurns: StoredTurn[]) {
    if (active.formatSlug !== 'one-way-recorded') return;
    if (currentTurns[currentTurns.length - 1]?.speaker !== 'ai') return;
    changeStage({ phase: 'prep', endsAtMs: clockMs() + ONE_WAY_PREP_SEC * 1000 });
  }

  function startAnswerStage() {
    turnStartRef.current = clockMs();
    changeStage({ phase: 'answer', endsAtMs: clockMs() + ONE_WAY_ANSWER_SEC * 1000 });
  }

  function handleTick() {
    setElapsedSec(Math.floor(clockMs() / 1000));
    const current = stageRef.current;
    if (!current || clockMs() < current.endsAtMs) return;
    if (current.phase === 'prep') startAnswerStage();
    else void submitAnswer();
  }
  const tickRef = useRef(handleTick);
  useEffect(() => {
    tickRef.current = handleTick;
  });

  useEffect(() => {
    if (paused || finished) return;
    const timer = setInterval(() => tickRef.current(), 1000);
    return () => clearInterval(timer);
  }, [paused, finished]);

  // Keep the newest message in view when the transcript is taller than its box.
  useEffect(() => {
    const box = transcriptRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [turns]);

  function handleTogglePause() {
    if (paused) {
      clockRef.current.since = Date.now();
    } else {
      clockRef.current = { base: clockMs(), since: null };
      speech.stop();
      interruptAiSpeech();
    }
    setPaused(!paused);
  }

  function speakText(raw: string) {
    if (!('speechSynthesis' in window)) return;
    const { name, text } = splitPanelSpeaker(raw);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 1.02;
    utterance.pitch = PANEL.find((p) => p.name === name)?.pitch ?? 1;
    utterance.onstart = () => setAiSpeaking(true);
    utterance.onend = () => setAiSpeaking(false);
    utterance.onerror = () => setAiSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  async function requestAiReply(active: StoredSession, currentTurns: StoredTurn[]) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setStreaming(true);
    changeStage(null);
    setError('');
    const startMs = clockMs();

    try {
      const res = await fetch(`/api/sessions/${active.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          trackSlug: active.trackSlug,
          level: active.level,
          role: active.role,
          companyName: active.companyName,
          formatSlug: active.formatSlug,
          durationMinutes: active.durationMinutes,
          difficulty: active.difficulty,
          persona: active.persona,
          questionIds: active.questionPlan.map((q) => q.id),
          elapsedSec: Math.floor(startMs / 1000),
          turns: currentTurns.map((t) => ({ speaker: t.speaker, text: t.text })),
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Could not reach the interviewer.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      const replyTurn = (): StoredTurn => ({
        speaker: 'ai',
        text: cleanReply(fullText),
        startMs,
        endMs: clockMs(),
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fullText += decoder.decode(value, { stream: true });
        setTurns([...currentTurns, replyTurn()]);
      }
      if (!cleanReply(fullText)) throw new Error('The interviewer sent an empty reply.');

      const nextTurns = [...currentTurns, replyTurn()];
      const closing = isClosingReply(fullText);
      setTurns(nextTurns);
      setFinished(closing);
      persist(active, nextTurns, closing);
      turnStartRef.current = clockMs();
      if (!closing) beginOneWayStage(active, nextTurns);
      if (ttsEnabled) speakText(cleanReply(fullText));
    } catch (err) {
      if (controller.signal.aborted) return;
      setTurns(currentTurns);
      setError(err instanceof Error ? err.message : 'Could not reach the interviewer.');
    } finally {
      if (requestRef.current === controller) setStreaming(false);
    }
  }

  function takeAnswer(): StoredTurn {
    speech.stop();
    return {
      speaker: 'user',
      text: input.trim(),
      startMs: turnStartRef.current,
      endMs: clockMs(),
      speech: speech.takeSpeech(),
    };
  }

  // One-way answers are submitted when time runs out, even if they are empty.
  async function submitAnswer() {
    if (!session) return;
    const nextTurns = [...turns, takeAnswer()];
    setTurns(nextTurns);
    setInput('');
    persist(session, nextTurns);
    await requestAiReply(session, nextTurns);
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (canAnswer && input.trim()) void submitAnswer();
  }

  function handleRepeatQuestion() {
    const lastAi = [...turns].reverse().find((t) => t.speaker === 'ai');
    if (lastAi) speakText(lastAi.text);
  }

  function handleToggleMic() {
    if (speech.active) {
      speech.stop();
      return;
    }
    setError('');
    interruptAiSpeech();
    speech.start(input);
  }

  function handleSnapshot(
    ...[kind, label, body]: [Parameters<typeof withSnapshot>[1], string, string]
  ) {
    speech.stop();
    setInput((prev) => withSnapshot(prev, kind, label, body));
  }

  async function handleEndInterview() {
    if (!session || ending) return;
    const finalTurns = input.trim() ? [...turns, takeAnswer()] : turns;
    if (!finalTurns.some((t) => t.speaker === 'user' && t.text.trim())) {
      setError('Answer at least one question to get a report.');
      return;
    }
    requestRef.current?.abort();
    setStreaming(false);
    interruptAiSpeech();
    speech.stop();
    changeStage(null);
    setTurns(finalTurns);
    setInput('');
    setFinished(true);
    persist(session, finalTurns, true);
    setEnding(true);
    setError('');
    try {
      const res = await fetch(`/api/sessions/${session.id}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackSlug: session.trackSlug,
          level: session.level,
          jobDescription: session.jobDescription,
          questionIds: session.questionPlan.map((q) => q.id),
          turns: finalTurns,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || 'Could not grade this interview.');

      saveReport({
        id: data.id,
        sessionId: session.id,
        trackSlug: session.trackSlug,
        level: session.level,
        role: session.role,
        createdAt: data.createdAt,
        modelVersion: data.modelVersion,
        promptVersion: data.promptVersion,
        report: data.report,
        deliveryMetrics: data.deliveryMetrics,
      });
      router.push(`/app/reports/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not grade this interview.');
      setEnding(false);
    }
  }

  if (loading) return <PageSkeleton />;
  if (!session) {
    return (
      <ErrorState
        title="Session not found"
        description="Start a new mock interview from the practice setup page."
        onRetry={() => router.push('/app/practice/new')}
      />
    );
  }

  const timeUp = elapsedSec >= session.durationMinutes * 60;
  const hasWorkspaceRoom =
    session.trackSlug === 'software-engineering' ||
    session.trackSlug === 'system-design' ||
    session.trackSlug === 'consulting';

  const chatTranscriptSection = (
    <div className="space-y-5">
      <LiveCaption
        speaker={lastTurn?.speaker ?? null}
        text={splitPanelSpeaker(lastTurn?.text ?? '').text}
        visible={captionsVisible}
        onToggle={() => setCaptionsVisible((v) => !v)}
      />

      <Card>
        <CardContent className="space-y-4 p-5">
          <div
            ref={transcriptRef}
            role="region"
            aria-label="Conversation"
            tabIndex={0}
            className="max-h-[380px] space-y-3 overflow-y-auto pr-1"
          >
            {turns.map((turn, idx) => (
              <TranscriptLine key={idx} speaker={turn.speaker} text={turn.text} />
            ))}
          </div>

          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}

          {replyMissing && !ending && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void requestAiReply(session, turns)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Get the interviewer’s reply
            </Button>
          )}

          {stage && (
            <div
              role="timer"
              className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3 text-sm text-text"
            >
              <span>
                {stage.phase === 'prep' ? 'Time to think' : 'Time to answer'}:{' '}
                <span className="figure">
                  {Math.max(0, Math.ceil(stage.endsAtMs / 1000 - elapsedSec))}s
                </span>
              </span>
              {stage.phase === 'prep' && (
                <Button type="button" size="sm" onClick={startAnswerStage}>
                  Start answering
                </Button>
              )}
            </div>
          )}

          {timeUp && !finished && !isOneWay && (
            <p role="status" className="text-xs text-warning">
              Time is up. Finish this answer and the interviewer will close.
            </p>
          )}

          {finished ? (
            <p role="status" className="text-sm text-text-muted">
              The interview is over. Choose “Get my report” to see your feedback.
            </p>
          ) : (
            <form onSubmit={handleSend} className="flex flex-col gap-3 sm:flex-row">
              <div className="flex gap-2 sm:self-end">
                <Button
                  type="button"
                  variant={speech.active ? 'danger' : 'outline'}
                  onClick={handleToggleMic}
                  aria-label={speech.active ? 'Listening, stop microphone' : 'Speak, start microphone'}
                  disabled={!canAnswer}
                >
                  {speech.active ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {speech.active ? 'Listening' : 'Speak'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    if (ttsEnabled) interruptAiSpeech();
                    setTtsEnabled((t) => !t);
                  }}
                  aria-label={ttsEnabled ? 'Mute interviewer voice' : 'Unmute interviewer voice'}
                >
                  {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </Button>
              </div>
              <textarea
                rows={2}
                aria-label="Your interview answer"
                value={input}
                onChange={(e) => {
                  interruptAiSpeech();
                  speech.stop();
                  setInput(e.target.value);
                }}
                placeholder={
                  paused
                    ? 'Session paused. Click Resume when ready...'
                    : stage?.phase === 'prep'
                      ? 'You can answer when the thinking time ends...'
                      : 'Speak with the mic or type your answer here...'
                }
                disabled={!canAnswer}
                className="flex-1 border border-border bg-bg p-3 text-sm text-text placeholder:text-text-muted"
              />
              <Button type="submit" disabled={!canAnswer || !input.trim()} className="sm:self-end">
                <Send className="h-4 w-4" />
                Send answer
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Mock interview: {session.role}</h1>
      <div className="flex flex-col justify-between gap-4 border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <InterviewerOrb
            speaking={streaming || aiSpeaking}
            name={`${session.formatSlug === 'panel' ? 'Panel' : 'Alex'} · ${session.role} (${session.level.replace('_', ' ')})`}
          />
          <Badge variant="neutral">Browser voice + text</Badge>
          {session.formatSlug === 'panel' && (
            <Badge variant="primary">Panel (3 interviewers)</Badge>
          )}
          {session.formatSlug === 'one-way-recorded' && (
            <Badge variant="warning">One-way (30s prep / 2 min answer)</Badge>
          )}
          <MicBadge active={speech.active} />
        </div>

        <SessionTimer
          elapsedSec={elapsedSec}
          durationMinutes={session.durationMinutes}
          canPause={!isOneWay}
          finished={finished}
          paused={paused}
          onTogglePause={handleTogglePause}
          onRepeatQuestion={handleRepeatQuestion}
          onEndInterview={handleEndInterview}
          ending={ending}
        />
      </div>

      {hasWorkspaceRoom ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">{chatTranscriptSection}</div>
          <div className="lg:col-span-7">
            {session.trackSlug === 'software-engineering' && (
              <CodingRoom
                initialProblemId={session.questionPlan.find((q) => q.workspaceId)?.workspaceId}
                onSnapshot={(code, testSummary, hintsUsed) => {
                  handleSnapshot('Code Snapshot', `${testSummary} | Hints: ${hintsUsed}`, code);
                }}
              />
            )}
            {session.trackSlug === 'system-design' && (
              <WhiteboardRoom
                onSnapshot={(summaryText, currentPhase) => {
                  handleSnapshot('Whiteboard', `Phase: ${currentPhase}`, summaryText);
                }}
              />
            )}
            {session.trackSlug === 'consulting' && (
              <CaseRoom
                cases={casesForQuestions(session.questionPlan)}
                onSnapshot={(scratchpadText, revealedCount) => {
                  handleSnapshot(
                    'Case Scratchpad',
                    `Exhibits revealed: ${revealedCount}`,
                    scratchpadText
                  );
                }}
              />
            )}
          </div>
        </div>
      ) : (
        chatTranscriptSection
      )}
    </div>
  );
}
