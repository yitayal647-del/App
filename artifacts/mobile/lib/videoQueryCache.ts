import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { VideoItem } from "@workspace/api-client-react";

type CachedVideoPatch = (video: VideoItem) => VideoItem;

function patchVideos(value: unknown, videoId: string, patch: CachedVideoPatch): unknown {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const patched = patchVideos(item, videoId, patch);
      if (patched !== item) changed = true;
      return patched;
    });
    return changed ? next : value;
  }
  if (!value || typeof value !== "object") return value;

  const record = value as Record<string, unknown>;
  if (
    record.id === videoId &&
    typeof record.playbackUrl === "string" &&
    typeof record.likesCount === "number"
  ) {
    return patch(record as unknown as VideoItem);
  }

  let changed = false;
  const next: Record<string, unknown> = { ...record };
  for (const key of ["pages", "items", "video", "data"]) {
    if (!(key in record)) continue;
    const patched = patchVideos(record[key], videoId, patch);
    if (patched !== record[key]) {
      next[key] = patched;
      changed = true;
    }
  }
  return changed ? next : value;
}

export function patchCachedVideos(
  queryClient: QueryClient,
  videoId: string,
  patch: CachedVideoPatch,
) {
  for (const query of queryClient.getQueryCache().getAll()) {
    const previous = query.state.data;
    if (previous === undefined) continue;
    const next = patchVideos(previous, videoId, patch);
    if (next !== previous) queryClient.setQueryData(query.queryKey as QueryKey, next);
  }
}
