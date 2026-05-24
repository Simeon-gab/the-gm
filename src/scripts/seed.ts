/**
 * Seed a test store.
 *
 * Usage:
 *   npx tsx src/scripts/seed.ts
 *
 * Creates a single store row so local dev has something to query against.
 * Safe to re-run — uses upsert by owner_phone.
 */

import { supabaseAdmin } from '../lib/supabase/admin';

async function main() {
  const { data, error } = await supabaseAdmin
    .from('stores')
    .upsert(
      {
        owner_name: 'Test Owner',
        owner_phone: '+2348012345678',
        owner_email: 'test@example.com',
        store_name: 'Test Supermarket',
        store_type: 'supermarket',
        timezone: 'Africa/Lagos',
        briefing_time: '06:30:00',
        language_preference: 'en-NG',
        tone_preference: 'professional_warm',
        currency: 'NGN',
        escalation_threshold: 50000,
      },
      { onConflict: 'owner_phone' }
    )
    .select()
    .single();

  if (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
  console.log('Store seeded:');
  console.log(JSON.stringify(data, null, 2));
}

main();
