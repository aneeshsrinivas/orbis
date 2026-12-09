import type { Metadata } from "next";
import Link from "next/link";
import { StorefrontExample } from "@/app/_components/SurfaceVisuals";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Storefront Checkout Example | Orbis",
  description: "Explore a read-only checkout flowchart, implementation spec, and resolved design review in Orbis.",
  alternates: { canonical: "/example" },
  openGraph: { url: "/example", title: "Storefront Checkout Example | Orbis", images: ["/social/orbis-og.png"] },
};

export default function ExamplePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
      <Button variant="ghost" size="sm" asChild><Link href="/">Back to Orbis</Link></Button>
      <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">Storefront checkout workspace</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        See how a payment decision on the canvas becomes an acceptance criterion in the spec and gets reviewed.
      </p>
      <StorefrontExample reviewLink />
      <section id="payment-review" className="mt-6 scroll-mt-24 rounded-xl border border-white/10 bg-card p-5" aria-labelledby="payment-review-title">
        <p className="text-sm text-muted-foreground">Resolved review thread</p>
        <h2 id="payment-review-title" className="mt-2 text-xl font-semibold">Was payment approved?</h2>
        <ol className="mt-4 space-y-3 text-sm">
          <li><strong>Reviewer:</strong> What happens to the cart if the payment provider declines the attempt?</li>
          <li><strong>Author:</strong> The customer keeps their cart and can retry. No order is created.</li>
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">Resolution: Added the decline path to the flow and reflected it in the acceptance criterion.</p>
      </section>
    </main>
  );
}
