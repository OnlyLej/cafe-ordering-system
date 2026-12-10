import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

/** Usage: tsx scripts/grant-role.ts <email> <staff|admin|customer>. Example: tsx scripts/grant-role.ts lejematienzo@gmail.com admin */
async function main() {
  await import("../lib/firebase-admin");
  const { getAuth } = await import("firebase-admin/auth");
  const [email, role] = process.argv.slice(2);
  if (!email || !["staff", "admin", "customer"].includes(role ?? "")) {
    throw new Error("Usage: tsx scripts/grant-role.ts <email> <staff|admin|customer>\nExample: tsx scripts/grant-role.ts lejematienzo@gmail.com admin");
  }
  const user = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(user.uid, { role });
  console.log(`Granted ${role} role to ${email} (${user.uid}).`);
  console.log("Sign out and back in for the claim to appear in the nav.");
}

main();