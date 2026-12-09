// Stand-in for "firebase/storage": uploads become local object URLs.
export const uploaded = new Map<string, string>();
export const getStorage = () => ({ __preview: true });
export const ref = (_s: unknown, path: string) => ({ fullPath: path });
export async function getDownloadURL(r: { fullPath: string }) {
  const url = uploaded.get(r.fullPath);
  if (!url) throw new Error(`Nothing uploaded at ${r.fullPath}`);
  return url;
}
export async function deleteObject(r: { fullPath: string }) {
  const url = uploaded.get(r.fullPath);
  if (url) URL.revokeObjectURL(url);
  uploaded.delete(r.fullPath);
}
