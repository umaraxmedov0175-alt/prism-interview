import { createGroqClient } from './groq';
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

export function getTextModel(): string {
  return process.env.GROQ_API_KEY
    ? process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-20b'
    : process.env.GEMINI_TEXT_MODEL || 'gemini-4-hydrogen';
}

export function getLiveModel(): string {
  return process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live';
}

// Prefer Groq for text when configured; retain Gemini for existing deployments.
export function getTextClient() {
  if (process.env.GROQ_API_KEY) return createGroqClient(process.env.GROQ_API_KEY);
  return getGeminiClient();
}
