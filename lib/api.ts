import { z } from "zod";
export const error = (code: string, message: string, status = 400) => Response.json({ error: { code, message } }, { status });
export async function api<T>(path: string, init?: RequestInit): Promise<T> { const response = await fetch(`/api/v1${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } }); const body = await response.json(); if (!response.ok) throw new Error(body.error?.message ?? "Request failed"); return body.data; }
export const parse = <T>(schema: z.ZodType<T>, value: unknown) => { const result = schema.safeParse(value); if (!result.success) throw new Error("INVALID_REQUEST"); return result.data; };
