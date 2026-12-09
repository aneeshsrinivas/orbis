"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, OrganizationSwitcher, useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { PlanButton } from "@/components/PlanButton";

// Shared across every route (root layout). The landing page gets its section links and a way into
// the app; inside the app, the logo leads home to the dashboard and the plan status takes its place.
export function SiteHeader() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const isLandingPage = pathname === "/";
  const isAuthPage = ["/sign-in", "/sign-up"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  return (
    <header className="fixed inset-x-0 top-0 z-20 flex h-18 items-center justify-between border-b border-white/6 bg-background/70 px-4 backdrop-blur-md sm:px-6 md:px-10">
      <div className="flex items-center gap-2 sm:gap-6">
        <Link href={isSignedIn && !isLandingPage && !isAuthPage ? "/dashboard" : "/"} className="flex items-center gap-2 shrink-0">
          <Image src="/brand/orbis-mark.png" alt="" width={32} height={32} priority />
          <span className="text-xl font-semibold tracking-tight">Orbis</span>
        </Link>

        {isLandingPage && (
          <nav aria-label="Landing sections" className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <Link href="#example" className="transition-colors hover:text-foreground">Example</Link>
            <Link href="#product" className="transition-colors hover:text-foreground">Product</Link>
            <Link href="#how-it-works" className="transition-colors hover:text-foreground">How it works</Link>
          </nav>
        )}

        {isLoaded && isSignedIn && !isLandingPage && !isAuthPage && (
          <nav aria-label="App navigation" className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/dashboard"
              className={`rounded-md px-1.5 py-1.5 text-sm transition-colors sm:px-2.5 ${
                pathname === "/dashboard"
                  ? "bg-white/10 font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/workspaces"
              className={`rounded-md px-1.5 py-1.5 text-sm transition-colors sm:px-2.5 ${
                pathname.startsWith("/workspaces")
                  ? "bg-white/10 font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Workspaces
            </Link>
          </nav>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {isAuthPage ? null : !isLoaded ? (
          <div className="h-8 w-20 animate-pulse rounded-md bg-white/5" aria-hidden="true" />
        ) : isSignedIn ? (
          <>
            {!isLandingPage && (
              <>
                <div className="hidden sm:block">
                  <OrganizationSwitcher afterCreateOrganizationUrl="/dashboard" afterSelectOrganizationUrl="/dashboard" />
                </div>
                <div className="hidden md:block">
                  <PlanButton />
                </div>
              </>
            )}
            <UserButton />
          </>
        ) : (
          <Button asChild variant="ghost" size="sm">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
