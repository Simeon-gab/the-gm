/**
 * Database types — hand-maintained for now.
 *
 * In Phase 2 we'll switch to auto-generated types via:
 *   npx supabase gen types typescript --project-id <id> > src/lib/supabase/types.ts
 *
 * Until then, edit this file when you change the schema.
 */

export type StoreType =
  | 'supermarket'
  | 'pharmacy'
  | 'restaurant'
  | 'building_materials'
  | 'distribution'
  | 'other';

export type CustomerTier = 'new' | 'regular' | 'vip' | 'lapsed' | 'at_risk';

export type EventSeverity = 'routine' | 'notable' | 'urgent';

export type BriefingType = 'morning' | 'weekly' | 'monthly' | 'alert';

export type ConversationRole = 'owner' | 'gm';

export type POStatus =
  | 'draft'
  | 'awaiting_approval'
  | 'sent'
  | 'received'
  | 'cancelled';

export type IntelType =
  | 'competitor_price'
  | 'commodity_price'
  | 'news'
  | 'trend';

export interface Store {
  id: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string | null;
  store_name: string;
  store_type: StoreType | null;
  timezone: string;
  briefing_time: string;
  language_preference: string;
  tone_preference: string;
  voice_id: string | null;
  currency: string;
  escalation_threshold: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  external_id: string | null;
  name: string;
  category: string | null;
  cost_price: number | null;
  sell_price: number | null;
  current_stock: number;
  reorder_point: number | null;
  reorder_quantity: number | null;
  supplier_id: string | null;
  unit: string;
  is_active: boolean;
  last_sold_at: string | null;
  updated_at: string;
}

export interface TransactionItem {
  product_id: string;
  product_name: string;
  qty: number;
  unit_price: number;
  total: number;
}

export interface Transaction {
  id: string;
  store_id: string;
  external_id: string | null;
  total_amount: number;
  items: TransactionItem[];
  payment_method: string | null;
  cashier_name: string | null;
  customer_id: string | null;
  occurred_at: string;
  created_at: string;
}

export interface Customer {
  id: string;
  store_id: string;
  phone: string | null;
  name: string | null;
  tier: CustomerTier;
  first_seen: string;
  last_seen: string | null;
  total_spent: number;
  visit_count: number;
  preferences: Record<string, unknown>;
  notes: string | null;
}

export interface Supplier {
  id: string;
  store_id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  products_supplied: string[] | null;
  payment_terms: string | null;
  lead_time_days: number;
  reliability_score: number;
  last_order_at: string | null;
  notes: string | null;
}

export interface Event {
  id: string;
  store_id: string;
  event_type: string;
  severity: EventSeverity;
  title: string;
  payload: Record<string, unknown>;
  occurred_at: string;
  briefed_at: string | null;
  resolved_at: string | null;
}

export interface Conversation {
  id: string;
  store_id: string;
  role: ConversationRole;
  content: string;
  audio_url: string | null;
  created_at: string;
}

export interface Briefing {
  id: string;
  store_id: string;
  briefing_type: BriefingType;
  transcript: string;
  audio_url: string | null;
  delivered_at: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  store_id: string;
  supplier_id: string | null;
  status: POStatus;
  items: TransactionItem[];
  total_amount: number | null;
  notes: string | null;
  drafted_at: string;
  approved_at: string | null;
  sent_at: string | null;
  received_at: string | null;
}

export interface MarketIntel {
  id: string;
  store_id: string | null;
  intel_type: IntelType;
  source: string | null;
  title: string | null;
  content: string | null;
  relevance_score: number | null;
  observed_at: string;
}
