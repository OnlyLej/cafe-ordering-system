import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { adminDb } = await import("../lib/firebase-admin");
  const cat = adminDb.collection("menuCategories").doc("coffee");
  await cat.set({ name: "Coffee", order: 0, visible: true });
  await adminDb.collection("menuCategories").doc("pastries").set({ name: "Pastries", order: 1, visible: true });
  await adminDb.collection("menuItems").doc("latte").set({ categoryId: "coffee", name: "Cafe Latte", description: "Espresso with silky steamed milk", price: 160, tags: ["bestseller"], allergens: ["milk"], prepTime: 5, available: true, visible: true, featured: true, order: 0, optionGroupIds: [] });
  await adminDb.collection("menuItems").doc("americano").set({ categoryId: "coffee", name: "Americano", description: "Double shot over hot water", price: 130, tags: [], allergens: [], prepTime: 3, available: true, visible: true, featured: false, order: 1, optionGroupIds: [] });
  await adminDb.collection("menuItems").doc("croissant").set({ categoryId: "pastries", name: "Butter croissant", description: "Laminated dough, baked every morning", price: 95, tags: ["food"], allergens: ["gluten", "dairy"], prepTime: 1, available: true, visible: true, featured: false, order: 0, optionGroupIds: [] });
  await adminDb.collection("optionGroups").doc("milk").set({ name: "Milk", type: "single", required: true, min: 1, max: 1, options: [{ name: "Regular", priceDelta: 0, default: true }, { name: "Oat", priceDelta: 25, default: false }] });
  await adminDb.collection("rewards").doc("free-drink").set({ name: "Free drink", points: 100, active: true });
  await adminDb.collection("rewards").doc("free-pastry").set({ name: "Free pastry", points: 60, active: true });
  await adminDb.collection("settings").doc("general").set({ pointsPerPeso: 100 });
  await adminDb.collection("songSettings").doc("default").set({ provider: "deezer", playbackMode: "AUTO", moderationMode: "auto", limits: { maxRequestsPerOrder: 5, maxSongLengthMs: 420000 }, blocklist: [] });
  console.log("Seeded");
}

main().catch((error) => { console.error(error); process.exit(1); });
