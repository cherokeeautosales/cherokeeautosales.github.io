// In-memory stand-in for the parts of "firebase/firestore" the dashboard uses.
import { samplePosts, sampleVehicles } from "./data";

const clone = <T,>(v: T): T => structuredClone(v);
const stores: Record<string, Map<string, Record<string, any>>> = {
  vehicles: new Map(Object.entries(sampleVehicles).map(([k, v]) => [k, clone(v)])),
  posts: new Map(Object.entries(samplePosts).map(([k, v]) => [k, clone(v)])),
};
const store = (name: string) => (stores[name] ??= new Map());
const wait = () => new Promise((r) => setTimeout(r, 250));

type Ref = { col: string; id: string };
export type Firestore = { __preview: true };
export const getFirestore = (): Firestore => ({ __preview: true });
export const collection = (_db: unknown, name: string) => ({ name });
export const doc = (_db: unknown, col: string, id: string): Ref => ({ col, id });

export async function getDocs(col: { name: string }) {
  await wait();
  return {
    docs: [...store(col.name).entries()].map(([id, v]) => ({ id, data: () => clone(v) })),
  };
}
export async function setDoc(ref: Ref, data: Record<string, any>) {
  await wait();
  store(ref.col).set(ref.id, clone(data));
}
export async function updateDoc(ref: Ref, data: Record<string, any>) {
  await wait();
  const s = store(ref.col);
  if (!s.has(ref.id)) throw new Error(`No document ${ref.col}/${ref.id}`);
  s.set(ref.id, { ...s.get(ref.id), ...clone(data) });
}
export async function deleteDoc(ref: Ref) {
  await wait();
  store(ref.col).delete(ref.id);
}
