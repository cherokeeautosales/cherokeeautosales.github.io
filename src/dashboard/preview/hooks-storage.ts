// Stand-in for "react-firebase-hooks/storage".
import { uploaded } from "./storage";

export function useUploadFile() {
  const upload = async (r: { fullPath: string }, file: Blob) => {
    await new Promise((res) => setTimeout(res, 300));
    uploaded.set(r.fullPath, URL.createObjectURL(file));
    return { ref: r };
  };
  return [upload, false, undefined, undefined] as const;
}
