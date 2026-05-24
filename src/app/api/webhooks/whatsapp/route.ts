/**
 * WhatsApp Business Cloud API webhook.
 *
 * GET  /api/webhooks/whatsapp  → verification challenge from Meta
 * POST /api/webhooks/whatsapp  → message events from Meta
 *
 * Setup:
 *   Meta App Dashboard → WhatsApp → Configuration → Webhooks
 *   - Callback URL: https://<your-app>/api/webhooks/whatsapp
 *   - Verify token: the value of WHATSAPP_VERIFY_TOKEN
 *   - Subscribe to: messages
 */

import { NextRequest, NextResponse } from 'next/server';

/**
 * Verification handshake.
 * Meta sends:
 *   GET /webhook?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 * We respond with the challenge value (as text/plain) if the token matches.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? '', { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

/**
 * Incoming message event.
 *
 * Phase 4 implementation goal:
 *  - Verify X-Hub-Signature-256 against WHATSAPP_APP_SECRET
 *  - Parse the payload (text, audio, image)
 *  - Identify the store by phone_number_id
 *  - Emit Inngest event whatsapp.message.received
 *  - Return 200 fast
 */
export async function POST(req: NextRequest) {
  // TODO(phase-4): implement signature verification + event emission
  const _payload = await req.text();
  return NextResponse.json({ received: true }, { status: 200 });
}
