import type { MenuItem, Reservation } from "./types";
export type ApiResponse<T> = { data: T };
export type MenuResponse = { categories: { id: string; name: string; order: number; visible: boolean }[]; items: MenuItem[] };
export const cafeApi = { menu: () => fetch("/api/v1/menu").then(r => r.json() as Promise<ApiResponse<MenuResponse>>), reserve: (input: { date: string; time: string; partySize: number; name: string; phone: string; notes?: string }) => fetch("/api/v1/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }).then(r => r.json() as Promise<ApiResponse<Pick<Reservation, "id" | "guestToken">>>), };
