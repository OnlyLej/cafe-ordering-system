// tests/orders.test.ts
import { describe, expect, it } from "vitest";
import { canTransition, isOpen, normalizeStatus, shortId } from "@/lib/orders";

describe("order flow", () => {
  it("moves forward through the kitchen", () => {
    expect(canTransition("active", "preparing")).toBe(true);
    expect(canTransition("preparing", "ready")).toBe(true);
    expect(canTransition("ready", "completed")).toBe(true);
  });
  it("blocks jumps that skip or reverse the flow", () => {
    expect(canTransition("active", "completed")).toBe(false);
    expect(canTransition("completed", "preparing")).toBe(false);
    expect(canTransition("cancelled", "active")).toBe(false);
  });
  it("treats old 'served' orders as completed", () => {
    expect(normalizeStatus("served")).toBe("completed");
    expect(isOpen("served")).toBe(false);
    expect(isOpen("ready")).toBe(true);
  });
  it("makes a short, upper-case call number", () => { expect(shortId("abcdef123456")).toBe("ABCDEF"); });
});
