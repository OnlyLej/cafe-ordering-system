export type Role = "customer" | "staff" | "admin";
export type MenuCategory = { id: string; name: string; order: number; visible: boolean; icon?: string; coverImage?: string; schedule?: { start: string; end: string } };
export type MenuItem = { id: string; categoryId: string; name: string; description: string; price: number; imageUrl?: string; tags: string[]; allergens: string[]; prepTime: number; available: boolean; visible: boolean; featured: boolean; order: number; optionGroupIds: string[]; stock?: number };
export type PreOrderItem = { itemId: string; quantity: number; options?: string[] };
export type Reservation = { id: string; date: string; time: string; partySize: number; name: string; phone: string; notes?: string; status: string; code?: string; guestToken?: string; uid?: string; preOrderItems?: PreOrderItem[] };
export type OrderItem = { name: string; price: number; quantity: number; options?: string[] };
export type Order = { id: string; reservationId?: string; uid?: string; source: "reservation"|"walkin"; status: string; paymentStatus: string; items: OrderItem[]; totals: { subtotal: number; total: number }; pointsAwarded?: boolean };
export type SongRequest = { id: string; orderId: string; trackId: string; title: string; artist?: string; albumArt?: string; durationMs?: number; provider?: string; status: string; autoQueued?: boolean; votes?: number; uid?: string; createdAt?: unknown };
