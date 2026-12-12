// lib/types.ts
export type Role = "customer" | "staff" | "admin";
export type MenuCategory = { id: string; name: string; order: number; visible: boolean; icon?: string; coverImage?: string };
export type MenuItem = { id: string; categoryId: string; name: string; description: string; price: number; imageUrl?: string; tags: string[]; allergens: string[]; prepTime: number; available: boolean; visible: boolean; featured: boolean; order: number; optionGroupIds: string[]; stock?: number };
export type PreOrderItem = { itemId: string; quantity: number; options?: string[]; name?: string };
export type Reservation = { id: string; date: string; time: string; partySize: number; name: string; phone: string; notes?: string; status: string; code?: string; guestToken?: string; uid?: string; preOrderItems?: PreOrderItem[] };
export type OrderItem = { itemId?: string; name: string; price: number; quantity: number; options?: string[] };
export type Order = { id: string; reservationId?: string; uid?: string; source: "reservation" | "walkin"; status: string; paymentStatus: string; items: OrderItem[]; totals: { subtotal: number; discount?: number; tax?: number; total: number }; discount?: { type: "percent" | "amount"; value: number; reason?: string }; note?: string; label?: string; paidAt?: string; tendered?: number; change?: number; pointsAwarded?: boolean; pointsEarned?: number; memberCode?: string; linkedBy?: string; createdAt?: string };
export type SongRequest = { id: string; trackId: string; title: string; artist?: string; albumArt?: string; durationMs?: number; provider?: string; status: string; previewUrl?: string; requestedBy?: string; createdAt?: string; mine?: boolean };
export type SongSettings = { provider: string; playbackMode: string; moderationMode: "auto" | "manual"; limits: { maxRequestsPerOrder: number; maxSongLengthMs: number }; blocklist: string[]; autoFill: boolean; autoFillPlaylist: string };
