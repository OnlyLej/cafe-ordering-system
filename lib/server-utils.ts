import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
export const now = () => FieldValue.serverTimestamp();
export function collection(name: string) { return adminDb.collection(name); }
export async function getDoc(name: string, id: string) { const snap = await collection(name).doc(id).get(); return snap.exists ? { id: snap.id, ...snap.data() } : null; }
export async function listDocs(name: string, limit = 100) { const snap = await collection(name).limit(limit).get(); return snap.docs.map(d => ({ id: d.id, ...d.data() })); }

