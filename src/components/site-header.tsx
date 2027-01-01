"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRingIcon, LayoutDashboardIcon, LogOutIcon, RadarIcon } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Painel", icon: LayoutDashboardIcon },
  { href: "/alertas", label: "Alertas", icon: BellRingIcon },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const isLogin = pathname === "/login";

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <RadarIcon className="size-5 text-primary" />
          <span className="hidden sm:inline">Monitor de Concursos</span>
        </Link>
        {!isLogin && (
          <nav className="flex items-center gap-1">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    active && "bg-muted text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          {!isLogin && (
            <form action={logout}>
              <Button type="submit" variant="ghost" size="icon" aria-label="Sair">
                <LogOutIcon />
              </Button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
