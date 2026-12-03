import { queryOptions } from "@tanstack/react-query";
import { listJobs } from "@/lib/jobs.functions";

export function jobsQueryOptions(userId: string, showRetired: boolean, page: number) {
  return queryOptions({
    queryKey: ["jobs", userId, showRetired, page],
    queryFn: () => listJobs({ data: { showRetired, page } }),
    staleTime: 0,
    refetchInterval: 30_000,
  });
}
