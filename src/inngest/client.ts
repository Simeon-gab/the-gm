/**
 * Inngest client.
 *
 * Defines the event schema and exports the shared client.
 * Functions live in src/inngest/functions/*.
 */

import { Inngest, EventSchemas } from 'inngest';

// --- Event schema -----------------------------------------------------
// Every event the system emits is typed here.

type Events = {
  'briefing.morning.scheduled': {
    data: { store_id: string };
  };
  'briefing.weekly.scheduled': {
    data: { store_id: string };
  };
  'briefing.monthly.scheduled': {
    data: { store_id: string };
  };

  'loyverse.receipt.created': {
    data: { store_id: string; receipt_id: string };
  };
  'loyverse.sync.requested': {
    data: { store_id: string; since?: string };
  };

  'whatsapp.message.received': {
    data: { store_id: string; message_id: string };
  };

  'customer.tiering.scheduled': {
    data: { store_id: string };
  };

  'event.created': {
    data: { store_id: string; event_id: string };
  };
};

export const inngest = new Inngest({
  id: 'the-gm',
  schemas: new EventSchemas().fromRecord<Events>(),
});
