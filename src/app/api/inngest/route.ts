/**
 * Inngest webhook endpoint.
 *
 * Receives events from Inngest cloud and dispatches them to registered
 * functions. Add new functions to the `functions` array.
 */

import { serve } from 'inngest/next';
import { inngest } from '@/inngest/client';

// Import functions here as they're built.
// Phase 1: loyverseSync
// Phase 4: morningBriefing
// ...

const functions: Parameters<typeof serve>[0]['functions'] = [
  // morningBriefing,
  // loyverseSync,
];

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions,
});
