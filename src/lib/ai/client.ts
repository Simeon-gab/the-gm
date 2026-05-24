/**
 * Unified AI client.
 *
 * Provides typed access to:
 *  - Anthropic Claude (reasoning, orchestration, persona)
 *  - Groq (fast/cheap Llama, Whisper STT)
 *  - OpenAI (TTS and embeddings only — we do not use GPT models)
 *
 * Every call here costs money. Be deliberate. Log token usage to events
 * when it matters.
 */

import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import Groq from 'groq-sdk';

// --- Clients (lazy-initialized) ---------------------------------------

let _anthropic: Anthropic | null = null;
let _openai: OpenAI | null = null;
let _groq: Groq | null = null;

export function anthropic(): Anthropic {
  if (!_anthropic) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not set');
    }
    _anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _anthropic;
}

export function openai(): OpenAI {
  if (!_openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set');
    }
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openai;
}

export function groq(): Groq {
  if (!_groq) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY is not set');
    }
    _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return _groq;
}

// --- Model identifiers -------------------------------------------------

export const Models = {
  // Reasoning / persona / customer-facing
  CLAUDE_SONNET: 'claude-sonnet-4-5',
  CLAUDE_OPUS: 'claude-opus-4-6',

  // Fast / cheap structured work
  CLAUDE_HAIKU: 'claude-haiku-4-5',

  // High-volume background work (Groq)
  LLAMA_FAST: 'llama-3.3-70b-versatile',

  // Voice
  WHISPER: 'whisper-large-v3',
  TTS: 'tts-1-hd',

  // Embeddings
  EMBED: 'text-embedding-3-small',
} as const;

// --- Helpers -----------------------------------------------------------

/**
 * Generate an embedding for a string.
 * Cost: ~$0.00002 per 1K tokens. Effectively free at MVP volume.
 */
export async function embed(text: string): Promise<number[]> {
  const response = await openai().embeddings.create({
    model: Models.EMBED,
    input: text,
  });
  return response.data[0].embedding;
}
