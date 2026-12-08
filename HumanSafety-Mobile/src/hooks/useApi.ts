import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { Paged } from "@/api/contracts";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";

/** Every key carries the signed-in user and the active organization so caches never leak across accounts/workspaces. */
export function useScopedKey() {
  const { user, workspace } = useAuth();
  const scope = ["u", user?.id ?? "anon", workspace?.kind === "org" ? workspace.orgId : "-"] as const;
  return (...parts: (string | number | boolean | null | undefined)[]): QueryKey => [...scope, ...parts];
}

export function useApiQuery<T>(parts: (string | number | boolean | null | undefined)[], fn: () => Promise<T>, options: { enabled?: boolean; refetchInterval?: number | false; staleTime?: number } = {}) {
  const key = useScopedKey();
  return useQuery<T>({ queryKey: key(...parts), queryFn: fn, ...options });
}

export function usePaged<T>(parts: (string | number | boolean | null | undefined)[], fn: (cursor: string | null) => Promise<Paged<T>>, enabled = true, refetchInterval: number | false = false) {
  const key = useScopedKey();
  const q = useInfiniteQuery({ queryKey: key("paged", ...parts), queryFn: ({ pageParam }) => fn(pageParam), initialPageParam: null as string | null, getNextPageParam: (last) => last.nextCursor, enabled, refetchInterval });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return { ...q, items };
}

/** Mutation that reports failures through the toast and invalidates the listed query families on success. */
export function useApiMutation<I, O>(fn: (input: I) => Promise<O>, opts: { invalidate?: (string | number)[][]; onSuccess?: (data: O, input: I) => void; onError?: (error: unknown, input: I) => void; silent?: boolean } = {}) {
  const qc = useQueryClient();
  const key = useScopedKey();
  const { t } = useI18n();
  const toast = useToast();
  return useMutation<O, unknown, I>({
    mutationFn: fn,
    onSuccess: (data, input) => {
      for (const parts of opts.invalidate ?? []) qc.invalidateQueries({ queryKey: key(...parts) });
      opts.onSuccess?.(data, input);
    },
    onError: (error, input) => {
      if (!opts.silent) toast.show(describeError(error, t), "danger");
      opts.onError?.(error, input);
    },
  });
}
