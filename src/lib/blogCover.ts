interface CoverSelection {
  cover?: string;
  coverFromSource?: boolean;
  coverBase?: string;
}

export function usesSourceCover(post: CoverSelection): boolean {
  return !post.cover && (post.coverFromSource ?? Boolean(post.coverBase));
}
