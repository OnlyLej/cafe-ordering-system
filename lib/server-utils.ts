import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { plain } from "./api";
export const now = () => FieldValue.serverTimestamp();
export function collection(name: string) { return adminDb.collection(name); }
export async function getDoc(name: string, id: string) { const snap = await collection(name).doc(id).get(); return snap.exists ? plain({ id: snap.id, ...snap.data() }) : null; }
export async function listDocs(name: string, limit = 200) { const snap = await collection(name).limit(limit).get(); return snap.docs.map(d => plain({ id: d.id, ...d.data() })); }
export const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
