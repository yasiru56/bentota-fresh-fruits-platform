/** Order rows as the API returns them (database column names). */
export type OrderStatus =
  | "placed"
  | "confirmed"
  | "packed"
  | "out-for-delivery"
  | "ready-for-pickup"
  | "delivered"
  | "picked-up"
  | "cancelled";

export interface OrderRow {
  id: string;
  order_no: string;
  access_token: string;
  idempotency_key: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  fulfilment_method: "delivery" | "pickup";
  fulfilment_date: string;
  zone_id: string | null;
  zone_name: string | null;
  address: string | null;
  landmark: string | null;
  slot_id: string | null;
  slot_label: string | null;
  pickup_time: string | null;
  gift_recipient_name: string | null;
  gift_recipient_phone: string | null;
  gift_message: string | null;
  subtotal: number;
  discount: number;
  promo_code: string | null;
  delivery_fee: number;
  total: number;
  payment_method: "cod" | "pay-at-pickup" | "bank-transfer";
  payment_status: "pending" | "paid";
  notes: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemRow {
  id: string;
  order_id: string;
  kind: string;
  ref_id: string;
  pack_id: string | null;
  name: string;
  pack_label: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface HistoryRow {
  id: string;
  order_id: string;
  status: OrderStatus;
  at: string;
  by_user: string | null;
  note: string | null;
}

export type OrderWithItems = OrderRow & { items: ItemRow[]; history: HistoryRow[] };
