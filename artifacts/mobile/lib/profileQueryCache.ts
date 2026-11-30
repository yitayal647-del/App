import type { QueryClient } from "@tanstack/react-query";
import type { UserProfile } from "@workspace/api-client-react";

type ProfileFields = Pick<UserProfile, "username" | "displayName" | "bio" | "avatarUrl">;

function patchNestedProfiles(
  value: unknown,
  userId: string,
  patch: Record<string, unknown>,
  depth = 0,
): unknown {
  if (depth > 12) return value;
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const updated = patchNestedProfiles(item, userId, patch, depth + 1);
      if (updated !== item) changed = true;
      return updated;
    });
    return changed ? next : value;
  }
  if (!value || typeof value !== "object") return value;

  const record = value as Record<string, unknown>;
  let next: Record<string, unknown> | null = null;
  if (record.id === userId && typeof record.username === "string") {
    next = { ...record, ...patch };
  }
  for (const [key, child] of Object.entries(record)) {
    const updated = patchNestedProfiles(child, userId, patch, depth + 1);
    if (updated !== child) {
      next ??= { ...record };
      next[key] = updated;
    }
  }
  return next ?? value;
}

export function patchCachedProfiles(
  queryClient: QueryClient,
  userId: string,
  profile: ProfileFields,
) {
  patchCachedProfileFields(queryClient, userId, profile);
}

export function patchCachedProfileFields(
  queryClient: QueryClient,
  userId: string,
  fields: Record<string, unknown>,
) {
  for (const query of queryClient.getQueryCache().getAll()) {
    const previous = query.state.data;
    if (previous === undefined) continue;
    const next = patchNestedProfiles(previous, userId, fields);
    if (next !== previous) queryClient.setQueryData(query.queryKey, next);
  }
}
