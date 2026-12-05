import { queryOptions } from "@tanstack/react-query";
import { getBoardData } from "@/lib/board.functions";

export function boardQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["board", userId],
    queryFn: () => getBoardData(),
    staleTime: 0,
  });
}
