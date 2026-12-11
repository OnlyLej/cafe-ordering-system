import MenuClient from "./menu-client";
export const metadata = { title: "Menu", description: "Coffee, pastries, and food. Live from the kitchen." };
export default function MenuPage() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:py-14">
      <MenuClient />
    </main>
  );
}
