import type { Role } from "@/lib/auth";

export type AppPath = "/jobs" | "/board" | "/users" | "/open-jobs" | "/my-applications";

export type NavigationItem = {
  title: string;
  to: AppPath;
  roles: Role[];
};

export const NAV_ITEMS: NavigationItem[] = [
  { title: "Jobs", to: "/jobs", roles: ["admin", "recruiter"] },
  { title: "Board", to: "/board", roles: ["admin", "recruiter"] },
  { title: "Users", to: "/users", roles: ["admin"] },
  { title: "Open jobs", to: "/open-jobs", roles: ["job_seeker"] },
  { title: "My applications", to: "/my-applications", roles: ["job_seeker"] },
];

export function navigationForRole(role: Role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function pageTitleForPath(pathname: string) {
  return NAV_ITEMS.find((item) => item.to === pathname)?.title ?? "EWork";
}
