import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HeroCta } from "./_components/HeroCta";
import { StorefrontExample } from "./_components/SurfaceVisuals";
import { STEPS, SURFACES } from "./_data/landing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-gradient-to-b from-primary/10 to-background px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
            Turn your next idea into a <span className="text-primary">diagram and a spec</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Draw a workflow, draft the requirements, and track the work in Orbis.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <HeroCta />
            <Button asChild size="lg" variant="outline">
              <Link href="#example">View example</Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="example" className="scroll-mt-20 px-5 pb-14 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">A checkout flow, from sketch to spec</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Example prompt: “Map the storefront checkout, include a payment retry, and write the acceptance criteria.”
          </p>
          <StorefrontExample />
        </div>
      </section>

      <section id="product" className="scroll-mt-20 border-t border-white/10 px-5 py-12 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">One agent, one workspace</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {SURFACES.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-xl border border-white/10 bg-card p-5">
                <Icon aria-hidden="true" className="size-5 text-primary" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-t border-white/10 px-5 py-12 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How it works</h2>
          <ol className="mt-5 grid list-decimal gap-5 pl-5 marker:text-primary md:grid-cols-3 md:gap-9">
            {STEPS.map(({ title, body }) => (
              <li key={title}>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
