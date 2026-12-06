import { queryOptions } from "@tanstack/react-query";
import { listUsers } from "@/lib/users.functions";

export function usersQueryOptions(userId: string) {
  return queryOptions({ queryKey: ["users", userId], queryFn: () => listUsers(), staleTime: 0 });
}
