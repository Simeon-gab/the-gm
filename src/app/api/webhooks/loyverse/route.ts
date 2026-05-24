/**
 * Loyverse webhook receiver.
 *
 * POST /api/webhooks/loyverse
 *
 * Handles receipt.created, receipt.updated, and similar events.
 *
 * Phase 1 implementation goal:
 *  - Verify HMAC signature against LOYVERSE_WEBHOOK_SECRET
 *  - Parse event type
 *  - Emit corresponding Inngest event (loyverse.receipt.created etc.)
 *  - Return 200 fast (do not do work in the webhook handler itself)
 */

import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  // TODO(phase-1): implement
  //   1. read raw body
  //   2. verify signature
  //   3. parse payload
  //   4. emit Inngest event
  const _payload = await req.text();

  return NextResponse.json({ received: true }, { status: 200 });
}

export async function GET() {
  return NextResponse.json({ status: 'ok', endpoint: 'loyverse' });
}
