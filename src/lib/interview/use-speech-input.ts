'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { countWords } from '@/lib/interview/room';

interface SpeechRecognitionEventLike {
  results: ArrayLike<{ 0: { transcript: string } }>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionConstructor = new () => SpeechRecognitionLike;

interface Options {
  onText: (text: string) => void;
  onSpeechStart: () => void;
  onError: (message: string) => void;
}

/** Browser speech-to-text that adds to the existing draft and measures speaking time. */
export function useSpeechInput({ onText, onSpeechStart, onError }: Options) {
  const [active, setActive] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const currentRef = useRef({ ms: 0, words: 0 });
  const totalRef = useRef({ ms: 0, words: 0 });

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    // Detach first, so a late result cannot overwrite text entered after stopping.
    recognition.onresult = null;
    recognition.onend = null;
    recognition.onerror = null;
    recognitionRef.current = null;
    try {
      recognition.stop();
    } catch {
      // Already stopped by the browser.
    }
    totalRef.current.ms += currentRef.current.ms;
    totalRef.current.words += currentRef.current.words;
    currentRef.current = { ms: 0, words: 0 };
    setActive(false);
  }, []);

  const start = useCallback(
    (draft: string) => {
      const win = window as unknown as {
        SpeechRecognition?: RecognitionConstructor;
        webkitSpeechRecognition?: RecognitionConstructor;
      };
      const Recognition = win.SpeechRecognition ?? win.webkitSpeechRecognition;
      if (!Recognition) {
        onError('Voice recognition is not supported in this browser. Please type your answer.');
        return;
      }
      stop();
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      let startedAt: number | null = null;

      recognition.onresult = (event) => {
        const now = Date.now();
        if (startedAt === null) {
          startedAt = now;
          onSpeechStart();
        }
        const transcript = Array.from(event.results, (r) => r[0].transcript.trim()).join(' ').trim();
        currentRef.current = { ms: now - startedAt, words: countWords(transcript) };
        onText([draft.trim(), transcript].filter(Boolean).join('\n\n'));
      };
      recognition.onerror = (event) => {
        stop();
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          onError('Microphone access is blocked. Allow it in your browser, or type your answer.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          onError('The microphone stopped working. Try again, or type your answer.');
        }
      };
      recognition.onend = stop;
      recognitionRef.current = recognition;
      recognition.start();
      setActive(true);
    },
    [onError, onSpeechStart, onText, stop]
  );

  /** Speaking time for the current answer. Resets the counter. */
  const takeSpeech = useCallback(() => {
    const speech = totalRef.current;
    totalRef.current = { ms: 0, words: 0 };
    return speech.words > 0 ? speech : undefined;
  }, []);

  useEffect(() => stop, [stop]);

  return { active, start, stop, takeSpeech };
}
