"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

export function HeroCta() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <Button size="lg" disabled className="gap-2 text-base opacity-70">
        Loading…
      </Button>
    );
  }

  return (
    <Button asChild size="lg" className="gap-2 text-base">
      <Link href={isSignedIn ? "/dashboard" : "/sign-up"}>
        {isSignedIn ? "Open dashboard" : "Create free account"}
        <ArrowRight className="size-4" />
      </Link>
    </Button>
  );
}
