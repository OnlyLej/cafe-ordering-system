"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Turnstile from "@/components/turnstile";
import AuthButton from "@/components/auth-button";
import { auth } from "@/lib/firebase";
import type { MenuItem } from "@/lib/types";

type FormValues = { date: string; time: string; name: string; phone: string; partySize: string; notes: string };
type Field = keyof FormValues;
type Success = { code: string; guestToken: string };
type Category = { id: string; name: string };

const initialForm: FormValues = { date: "", time: "", name: "", phone: "", partySize: "2", notes: "" };

/** The earliest a table can be booked: 30 minutes out, so the kitchen can prep. */
const LEAD_MINUTES = 30;

function todayISO() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + (Number.isFinite(minutes) ? minutes : 0);
}

/** The soonest bookable moment, used to grey out earlier times. */
function earliestSlot() {
  const slot = new Date(Date.now() + LEAD_MINUTES * 60_000);
  const rounded = new Date(slot.getTime() - (slot.getMinutes() % 30) * 60_000 - slot.getSeconds() * 1000 - slot.getMilliseconds());
  return rounded;
}

/** Half-hour slots from opening to close; today's earlier ones are disabled. */
const SLOTS = Array.from({ length: 26 }, (_, index) => `${String(7 + Math.floor(index / 2)).padStart(2, "0")}:${index % 2 === 0 ? "00" : "30"}`);

function validate(form: FormValues) {
  const errors: Partial<Record<Field, string>> = {};
  const today = todayISO();
  if (!form.date) errors.date = "Choose a date";
  else if (form.date < today) errors.date = "Past dates cannot be reserved";
  else if (form.date === today) {
    const slot = toMinutes(form.time);
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (!form.time || slot <= nowMinutes + LEAD_MINUTES) errors.time = "Pick a time at least 30 minutes from now";
  }
  if (!form.time && !errors.time) errors.time = "Choose a time";
  if (form.name.trim().length < 2) errors.name = "Enter your name";
  if (form.phone.trim().length < 7) errors.phone = "Enter a valid phone number";
  const partySize = Number(form.partySize);
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 20) errors.partySize = "Enter 1 to 20 guests";
  return errors;
}

export default function ReservePage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<Partial<Record<Field | "captcha", string>>>({});
  const [cart, setCart] = useState<Record<string, number>>({});
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Success>();
  const [notice, setNotice] = useState("");
  const [menuError, setMenuError] = useState("");
  /** A submitted form refuses further submits, so a double click cannot double-book. */
  const lockedRef = useRef(false);

  useEffect(() => {
    fetch("/api/v1/menu").then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Menu unavailable");
      setCategories(result.data?.categories ?? []);
      setItems((result.data?.items ?? []).filter((item: MenuItem) => item.available && item.visible));
    }).catch(() => setMenuError("Menu is unavailable, but you can still reserve a table."));
  }, []);

  const grouped = useMemo(() => categories.map(category => ({
    ...category,
    items: items.filter(item => item.categoryId === category.id),
  })).filter(group => group.items.length), [categories, items]);

  const cartTotals = useMemo(() => {
    const lines = Object.entries(cart).flatMap(([itemId, quantity]) => {
      const item = items.find(menu => menu.id === itemId);
      return item ? [{ item, quantity, line: item.price * quantity }] : [];
    });
    const subtotal = lines.reduce((sum, line) => sum + line.line, 0);
    return { subtotal, total: subtotal, count: lines.reduce((sum, line) => sum + line.quantity, 0) };
  }, [cart, items]);

  const slotDisabled = useCallback((slot: string) => {
    if (form.date !== todayISO()) return false;
    const earliest = earliestSlot();
    return toMinutes(slot) <= earliest.getHours() * 60 + earliest.getMinutes();
  }, [form.date]);

  function update(field: Field, value: string) {
    setForm(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined }));
  }

  function validateField(field: Field) {
    setErrors(current => ({ ...current, [field]: validate(form)[field] }));
  }

  function changeQuantity(id: string, delta: number) {
    setCart(current => {
      const next = { ...current, [id]: Math.max(0, (current[id] ?? 0) + delta) };
      if (!next[id]) delete next[id];
      return next;
    });
  }

  const resetCaptcha = useCallback(() => {
    setCaptchaToken("");
    setCaptchaKey(current => current + 1);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || lockedRef.current) return;
    const nextErrors: Partial<Record<Field | "captcha", string>> = validate(form);
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captchaToken) nextErrors.captcha = "Complete the captcha";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      resetCaptcha();
      setNotice("Fix the highlighted fields, then try again.");
      return;
    }
    setSubmitting(true);
    setNotice("");
    try {
      const preOrderItems = Object.entries(cart).map(([itemId, quantity]) => ({ itemId, quantity, options: [] as string[] }));
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const bearer = await auth.currentUser?.getIdToken();
      if (bearer) headers.Authorization = `Bearer ${bearer}`;
      const response = await fetch("/api/v1/reservations", { method: "POST", headers, body: JSON.stringify({ ...form, partySize: Number(form.partySize), preOrderItems, turnstileToken: captchaToken }) });
      const result = await response.json();
      if (response.ok) {
        lockedRef.current = true;
        setSuccess({ code: result.data?.code ?? "", guestToken: result.data?.guestToken ?? "" });
        setCart({});
        resetCaptcha();
      } else {
        setNotice(result.error?.message ?? "Could not reserve this table");
        resetCaptcha();
      }
    } catch {
      setNotice("Could not reserve this table");
      resetCaptcha();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:py-14">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Table booking</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-coffee-900 lg:text-5xl">Reserve and pre-order</h1>
          <p className="mt-3 max-w-xl text-coffee-700">Pick a future time, add a table, and pay cash at the counter after staff starts your order.</p>
        </div>
        <AuthButton />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form onSubmit={submit} className="grid gap-6" noValidate>
          <section className="rounded-2xl border border-coffee-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-coffee-900">Reservation details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-coffee-900">
                Date
                <input required name="date" type="date" min={todayISO()} value={form.date} onChange={event => update("date", event.target.value)} onBlur={() => validateField("date")} aria-invalid={Boolean(errors.date)} className={`mt-1 h-12 w-full rounded-xl border bg-coffee-50 px-3 text-sm ${errors.date ? "border-red-400" : "border-coffee-100"}`} />
                {errors.date && <span className="mt-1 block text-xs font-normal text-red-700">{errors.date}</span>}
              </label>
              <label className="block text-sm font-semibold text-coffee-900">
                Party size
                <select required name="partySize" value={form.partySize} onChange={event => update("partySize", event.target.value)} onBlur={() => validateField("partySize")} className="mt-1 h-12 w-full rounded-xl border border-coffee-100 bg-coffee-50 px-3 text-sm">
                  {Array.from({ length: 20 }, (_, index) => index + 1).map(size => <option key={size} value={size}>{size} {size === 1 ? "guest" : "guests"}</option>)}
                </select>
                {errors.partySize && <span className="mt-1 block text-xs font-normal text-red-700">{errors.partySize}</span>}
              </label>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-coffee-900">Time</legend>
              <p className="mt-1 text-xs text-coffee-500">{form.date === todayISO() ? "Only slots at least 30 minutes from now are bookable." : "All slots are open for this date."}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {SLOTS.map(slot => {
                  const disabled = slotDisabled(slot);
                  return (
                    <button key={slot} type="button" disabled={disabled} aria-pressed={form.time === slot} onClick={() => update("time", slot)} className={`press hit h-12 rounded-xl border text-sm font-semibold tabular-nums disabled:cursor-not-allowed disabled:opacity-30 ${form.time === slot ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-100 bg-white text-coffee-800"}`}>
                      {slot}
                    </button>
                  );
                })}
              </div>
              {errors.time && <p className="mt-2 text-xs font-normal text-red-700">{errors.time}</p>}
            </fieldset>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-coffee-900">
                Name
                <input required name="name" value={form.name} onChange={event => update("name", event.target.value)} onBlur={() => validateField("name")} aria-invalid={Boolean(errors.name)} className={`mt-1 h-12 w-full rounded-xl border bg-coffee-50 px-3 text-sm ${errors.name ? "border-red-400" : "border-coffee-100"}`} />
                {errors.name && <span className="mt-1 block text-xs font-normal text-red-700">{errors.name}</span>}
              </label>
              <label className="block text-sm font-semibold text-coffee-900">
                Phone
                <input required name="phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={event => update("phone", event.target.value)} onBlur={() => validateField("phone")} aria-invalid={Boolean(errors.phone)} className={`mt-1 h-12 w-full rounded-xl border bg-coffee-50 px-3 text-sm ${errors.phone ? "border-red-400" : "border-coffee-100"}`} />
                {errors.phone && <span className="mt-1 block text-xs font-normal text-red-700">{errors.phone}</span>}
              </label>
            </div>
            <label className="mt-4 block text-sm font-semibold text-coffee-900">
              Notes
              <textarea name="notes" value={form.notes} onChange={event => update("notes", event.target.value)} placeholder="Window seat, birthday, allergies…" className="mt-1 min-h-12 w-full rounded-xl border border-coffee-100 bg-coffee-50 px-3 py-3 text-sm" />
            </label>
          </section>

          <section className="rounded-2xl border border-coffee-100 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-coffee-900">Pre-order menu</h2>
              <span className="text-sm text-coffee-700">{cartTotals.count ? `${cartTotals.count} items` : "Optional"}</span>
            </div>
            {menuError && <p className="mt-3 rounded-xl bg-orange-100 px-3 py-2 text-sm text-coffee-900">{menuError}</p>}
            <div className="mt-4 grid gap-4">
              {grouped.map(group => (
                <div key={group.id} className="rounded-2xl bg-coffee-50/70 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-coffee-500">{group.name}</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {group.items.map(item => (
                      <article key={item.id} className="flex min-h-[88px] flex-col justify-between rounded-xl border border-coffee-100 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="font-semibold text-coffee-900">{item.name}</h4>
                            <span className="shrink-0 font-semibold tabular-nums text-coffee-900">{`₱${item.price.toFixed(2)}`}</span>
                          </div>
                          {item.description && <p className="mt-1 text-sm text-coffee-700 line-clamp-2">{item.description}</p>}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => changeQuantity(item.id, -1)} disabled={!cart[item.id]} aria-label={`Remove one ${item.name}`} className="press hit grid h-10 w-10 place-items-center rounded-full border border-coffee-100 text-lg font-bold disabled:opacity-35">&#8722;</button>
                            <span className="w-6 text-center text-sm font-semibold tabular-nums">{cart[item.id] ?? 0}</span>
                            <button type="button" onClick={() => changeQuantity(item.id, 1)} aria-label={`Add one ${item.name}`} className="press hit grid h-10 w-10 place-items-center rounded-full bg-coffee-700 text-lg font-bold text-white transition hover:bg-coffee-500">+</button>
                          </div>
                          {cart[item.id] ? <button type="button" onClick={() => setCart(current => { const next = { ...current }; delete next[item.id]; return next; })} className="text-xs font-semibold text-coffee-500">Remove</button> : <span className="text-xs text-coffee-500">Add</span>}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
              {!items.length && !menuError && <p className="rounded-xl bg-coffee-50 p-4 text-sm text-coffee-700">No pre-order items are available right now.</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-coffee-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-coffee-900">Confirm reservation</h2>
            <div className="mt-4"><Turnstile onToken={setCaptchaToken} resetKey={captchaKey} /></div>
            {errors.captcha && <p className="mt-2 text-xs text-red-700">{errors.captcha}</p>}
            {notice && <p className="mt-4 rounded-xl bg-orange-100 px-4 py-3 text-sm font-semibold text-coffee-900">{notice}</p>}
            <button type="submit" disabled={submitting} className="press mt-5 h-14 w-full rounded-2xl bg-coffee-700 text-base font-bold text-white hover:bg-coffee-500 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Sending request…" : "Request reservation"}</button>
          </section>
        </form>

        <aside className="lg:sticky lg:top-24 h-fit rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-coffee-900">Order summary</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(cart).length === 0 && <p className="text-sm text-coffee-700">No pre-order items yet. Add favorites on the left.</p>}
            {Object.entries(cart).map(([id, quantity]) => {
              const item = items.find(menu => menu.id === id);
              return item ? (
                <div key={id} className="flex justify-between gap-3 text-sm">
                  <span className="text-coffee-900">{quantity} &times; {item.name}</span>
                  <span className="tabular-nums text-coffee-700">{`₱${(item.price * quantity).toFixed(2)}`}</span>
                </div>
              ) : null;
            })}
          </div>
          <div className="mt-6 space-y-2 border-t border-coffee-100 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-coffee-700">Subtotal</span><span className="tabular-nums">{`₱${cartTotals.subtotal.toFixed(2)}`}</span></div>
            <div className="flex justify-between border-t border-coffee-100 pt-3 text-lg font-bold"><span>Total</span><span className="tabular-nums">{`₱${cartTotals.total.toFixed(2)}`}</span></div>
            <p className="text-xs text-coffee-500">No tax. Cash only, paid at the counter.</p>
          </div>
          {success && (
            <div className="enter mt-6 rounded-2xl bg-green-50 p-4">
              <h3 className="text-sm font-bold text-green-800">Reservation received</h3>
              <p className="mt-2 text-sm text-green-800">Tell the counter this code. It works for guests and staff.</p>
              <div className="mt-3 rounded-xl bg-white p-3 text-center text-3xl font-black tracking-[0.25em] text-coffee-900">{success.code}</div>
              <button type="button" onClick={() => navigator.clipboard?.writeText(success.code)} className="press mt-3 w-full rounded-xl border border-green-200 bg-white px-4 py-2 text-sm font-semibold text-green-800">Copy code</button>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
