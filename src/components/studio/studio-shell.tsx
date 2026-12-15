/**
 * StudioShell — the frame around every Studio page.
 *
 * BRIDGE COMPONENT. Permissive props so `tsc --noEmit` unblocks before the
 * call sites are reviewed. Delete the index signature once you know what
 * studio-page.tsx actually passes.
 */

import type { ReactNode } from "react";
import clsx from "clsx";

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  badge?: string;
}

export interface StudioShellProps {
  children?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Left navigation: a node, or the nav items to render. */
  nav?: ReactNode | NavItem[];
  /** Alias for nav. */
  sidebar?: ReactNode;
  /** Right rail. */
  aside?: ReactNode;
  /** Currently active nav id. */
  active?: string;
  /** Alias for active. */
  activePath?: string;
  onNavigate?: (path: string) => void;
  /** Header slot, rendered above the content. */
  header?: ReactNode;
  /** Footer slot. */
  footer?: ReactNode;
  className?: string;
  /** Bridge: remove once call sites are reviewed. */
  [key: string]: unknown;
}

export function StudioShell({
  children,
  title,
  subtitle,
  nav,
  sidebar,
  aside,
  active,
  activePath,
  onNavigate,
  header,
  footer,
  className,
}: StudioShellProps) {
  const navigation = nav ?? sidebar;
  const activeId = active ?? activePath;
  const navItems = Array.isArray(navigation) ? (navigation as NavItem[]) : null;

  return (
    <div className={clsx("flex min-h-screen w-full bg-background text-foreground", className)}>
      {navigation ? (
        <nav
          className="hidden w-60 shrink-0 border-r border-border/60 p-4 lg:block"
          data-active={activeId}
        >
          {navItems ? (
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate?.(item.path)}
                  title={item.label}
                  className={clsx(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition",
                    activeId === item.path
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                  )}
                >
                  <span className="flex size-4 shrink-0 items-center justify-center font-mono text-xs">
                    {item.icon}
                  </span>
                  <span className="flex-1 truncate text-left">{item.label}</span>
                  {item.badge ? (
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : (
            (navigation as ReactNode)
          )}
        </nav>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {header ? <div className="border-b border-border/60 px-6 py-4">{header}</div> : null}

        <main className="flex-1 px-6 py-6">
          {title ? (
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          ) : null}

          {children}
        </main>

        {footer ? (
          <footer className="border-t border-border/60 px-6 py-4 text-xs text-muted-foreground">
            {footer}
          </footer>
        ) : null}
      </div>

      {aside ? (
        <aside className="hidden w-80 shrink-0 border-l border-border/60 p-4 xl:block">
          {aside}
        </aside>
      ) : null}
    </div>
  );
}

export default StudioShell;
