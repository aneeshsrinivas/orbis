import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroCta } from "./_components/HeroCta";
import { STEPS, SURFACES } from "./_data/landing";

const EXAMPLE_FLOW = [
  "Browse catalog",
  "Add to cart",
  "Checkout",
  "Payment",
  "Order confirmed",
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <section className="bg-gradient-to-b from-primary/10 to-background px-6 py-20 md:px-10 md:py-28">
        <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">
            Turn your next idea into a
            <span className="text-primary"> diagram and a spec</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Chat with an AI agent that draws on your canvas and writes your
            docs in the same workspace.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <HeroCta />
            <Button asChild size="lg" variant="outline" className="text-base">
              <Link href="#example">See an example</Link>
            </Button>
          </div>
        </div>
      </section>

      <section
        id="example"
        className="scroll-mt-20 border-t border-white/10 px-6 py-16 md:px-10"
      >
        <div className="mx-auto max-w-5xl">
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Storefront flowchart to implementation spec
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Prompt: &ldquo;Draw a 5-step storefront checkout flow on the canvas and write the spec in the doc.&rdquo;
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/3 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Canvas output
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {EXAMPLE_FLOW.map((step, idx) => (
                  <div key={step} className="flex items-center gap-2">
                    <span className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-foreground">
                      {step}
                    </span>
                    {idx < EXAMPLE_FLOW.length - 1 && (
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Ask the agent to create flowcharts, architectures, or entity-relationship diagrams.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/3 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Document output
              </p>
              <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">## Storefront Checkout Spec</p>
                <p>1. <strong className="text-foreground">Catalog &amp; Cart:</strong> Persist line items by session.</p>
                <p>2. <strong className="text-foreground">Checkout &amp; Payment:</strong> Validate shipping, then authorize payment intent.</p>
                <p>3. <strong className="text-foreground">Confirmation:</strong> Create immutable order record and notify user.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="product"
        className="scroll-mt-20 border-t border-white/10 px-6 py-20 md:px-10"
      >
        <div className="mx-auto max-w-5xl">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              One agent, one workspace
            </h2>
            <p className="mt-4 text-muted-foreground">
              Sketch systems on a shared canvas, turn them into specs in the
              document, and track every workspace on a Kanban board.
            </p>
          </div>

          <div className="mt-14 flex flex-col gap-16">
            {SURFACES.map(({ icon: Icon, visual: Visual, ...surface }, i) => (
              <SurfaceRow
                key={surface.title}
                reverse={i % 2 === 1}
                icon={<Icon className="size-5" />}
                visual={<Visual />}
                {...surface}
              />
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-20 border-t border-white/10 px-6 py-20 md:px-10"
      >
        <div className="mx-auto max-w-5xl">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            From prompt to diagram to spec
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <Step
                key={step.title}
                number={String(i + 1).padStart(2, "0")}
                title={step.title}
              >
                {step.body}
              </Step>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-muted-foreground md:px-10">
        Orbis
      </footer>
    </div>
  );
}

function SurfaceRow({
  icon,
  title,
  description,
  bullets,
  reverse,
  visual,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  bullets: string[];
  reverse?: boolean;
  visual: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-10 md:flex-row md:items-center ${
        reverse ? "md:flex-row-reverse" : ""
      }`}
    >
      <div className="flex-1">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
          {icon}
        </div>
        <h3 className="mt-4 text-xl font-medium">{title}</h3>
        <p className="mt-2 text-muted-foreground">{description}</p>
        <ul className="mt-5 space-y-2.5">
          {bullets.map((bullet) => (
            <li
              key={bullet}
              className="flex items-start gap-2.5 text-sm text-muted-foreground"
            >
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
              {bullet}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex-1">{visual}</div>
    </div>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/60 font-mono text-[10px] text-primary">
          {number}
        </span>
        <span className="h-px flex-1 border-t border-dashed border-white/15" />
      </div>
      <h3 className="mt-4 font-medium">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
