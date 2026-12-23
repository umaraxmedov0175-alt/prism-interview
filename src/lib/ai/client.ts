import { createGroqClient, GROQ_CHAT_MODEL, GROQ_JSON_MODEL } from './groq';
import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

/** Interview replies need speed. Reports and drills need judgement. */
export function getTextModel(use: 'chat' | 'grading'): string {
  return process.env.GROQ_API_KEY
    ? use === 'chat'
      ? process.env.GROQ_TEXT_MODEL || GROQ_CHAT_MODEL
      : process.env.GROQ_GRADING_MODEL || GROQ_JSON_MODEL
    : process.env.GEMINI_TEXT_MODEL || 'gemini-4-hydrogen';
}

// Prefer Groq for text when configured; retain Gemini for existing deployments.
export function getTextClient() {
  if (process.env.GROQ_API_KEY) return createGroqClient(process.env.GROQ_API_KEY);
  return getGeminiClient();
}
