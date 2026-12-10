import MenuClient from "./menu-client";
export const metadata = { title: "Menu · The Daily Grind", description: "Coffee, pastries, and food. Live from the kitchen." };
export default function MenuPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Live menu</p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-coffee-900 lg:text-5xl">What we are serving</h1>
          <p className="mt-3 max-w-xl text-coffee-700">Filter by category. Sold-out items stay visible so you know what is coming back.</p>
        </div>
      </div>
      <div className="mt-8"><MenuClient /></div>
    </main>
  );
}