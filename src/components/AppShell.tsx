import { Link } from "@tanstack/react-router";
import { Home, Camera, Search, BarChart3, User, Leaf } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";

const NAV = [
  { to: "/", label: "Today", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/log", label: "Snap", icon: Camera, primary: true },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/coach", label: "SaviAI", icon: Leaf },
] as const;

export function AppShell({ children, title, subtitle }: { children: ReactNode; title?: string; subtitle?: string }) {
  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-28">
      {title && (
        <header className="px-5 pt-8 pb-4">
          <BrandMark className="mb-3 text-foreground" />
          {subtitle && <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{subtitle}</p>}
          <h1 className="text-3xl font-semibold text-foreground">{title}</h1>
        </header>
      )}
      <main className="px-5">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur">
        <ul className="mx-auto flex max-w-md items-end justify-around px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {NAV.map(({ to, label, icon: Icon, ...rest }) => (
            <li key={to}>
              <Link to={to} activeOptions={{ exact: true }} className="group flex flex-col items-center gap-1 text-[11px] font-semibold text-muted-foreground data-[status=active]:text-primary">
                {"primary" in rest ? (
                  <span className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-foreground shadow-card ring-4 ring-background"><Icon className="h-6 w-6" /></span>
                ) : (
                  <Icon className="h-5 w-5" />
                )}
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
