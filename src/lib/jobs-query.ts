import { queryOptions } from "@tanstack/react-query";
import { listJobs } from "@/lib/jobs.functions";
import type { JobFilter } from "@/lib/jobs";

export function jobsQueryOptions(userId: string, filter: JobFilter, page: number) {
  return queryOptions({
    queryKey: ["jobs", userId, filter, page],
    queryFn: () => listJobs({ data: { filter, page } }),
    staleTime: 0,
    refetchInterval: 30_000,
  });
}
