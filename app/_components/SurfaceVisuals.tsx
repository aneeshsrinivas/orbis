import Link from "next/link";
import { ArrowDown, FileText, KanbanSquare, Workflow } from "lucide-react";

const checkoutStages = ["Browse catalog", "Review cart", "Enter shipping details"];

const boardCards = [
  { status: "Planning", title: "Inventory checks", detail: "Define stock validation", accent: "text-muted-foreground" },
  { status: "In progress", title: "Payment retry", detail: "Keep the cart after a decline", accent: "text-sky-300" },
  { status: "In review", title: "Checkout spec", detail: "Review the acceptance criteria", accent: "text-amber-300" },
  { status: "Done", title: "Cart persistence", detail: "Restore the session cart", accent: "text-emerald-300" },
];

export function StorefrontExample({ reviewLink = false }: { reviewLink?: boolean }) {
  return (
    <div className="mt-8 overflow-hidden rounded-2xl border border-white/12 bg-card shadow-2xl shadow-black/30">
      <div className="border-b border-white/10 bg-white/4 px-5 py-4 sm:px-7">
        <p className="text-sm font-semibold">Storefront checkout</p>
        <p className="mt-1 text-sm text-muted-foreground">Read-only example · sample workspace</p>
      </div>

      <div className="grid md:grid-cols-[4fr_5fr]">
        <section aria-labelledby="example-canvas" className="min-w-0 border-b border-white/10 p-5 sm:p-7 md:border-r md:border-b-0">
          <h3 id="example-canvas" className="flex items-center gap-2 text-sm font-semibold">
            <Workflow aria-hidden="true" className="size-4 text-primary" />
            Checkout flowchart
          </h3>
          <ol className="mx-auto mt-5 grid max-w-sm gap-2 text-center text-sm">
            {checkoutStages.map((stage) => (
              <li key={stage} className="grid justify-items-center gap-2">
                <div className="w-full rounded-lg border border-white/15 bg-background px-3 py-2">{stage}</div>
                <ArrowDown aria-hidden="true" className="size-4 text-muted-foreground" />
              </li>
            ))}
            <li>
              <p className="rounded-lg border border-primary/45 bg-primary/10 px-3 py-2 font-semibold">
                {reviewLink ? (
                  <Link href="#payment-review" className="underline underline-offset-4">Was payment approved?</Link>
                ) : "Was payment approved?"}
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-2">
                <li className="rounded-lg border border-emerald-400/25 bg-emerald-400/8 px-2 py-3">
                  <strong className="block text-emerald-300">Yes</strong>
                  Confirm order
                </li>
                <li className="rounded-lg border border-amber-400/25 bg-amber-400/8 px-2 py-3">
                  <strong className="block text-amber-300">No</strong>
                  Keep cart and retry
                </li>
              </ul>
            </li>
          </ol>
        </section>

        <section aria-labelledby="example-doc" className="min-w-0 p-5 sm:p-7">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <FileText aria-hidden="true" className="size-4 text-primary" />
            Document
          </p>
          <h3 id="example-doc" className="mt-4 text-xl font-semibold">Storefront checkout spec</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Guide shoppers from a session cart to a confirmed order and let them recover from a declined payment.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
            <li>Restore cart contents when a shopper returns to checkout.</li>
            <li>Validate shipping details before submitting payment.</li>
            <li>Confirm the order only after payment is approved.</li>
          </ul>
          <div className="mt-5 rounded-lg border-l-2 border-primary bg-primary/8 p-3 text-sm">
            <p className="font-semibold">Acceptance criterion</p>
            <p className="mt-1">If payment is declined, keep the cart, offer another attempt, and create no order.</p>
          </div>
        </section>
      </div>

      <section aria-labelledby="example-board" className="border-t border-white/10 p-5 sm:p-7">
        <h3 id="example-board" className="flex items-center gap-2 text-sm font-semibold">
          <KanbanSquare aria-hidden="true" className="size-4 text-primary" />
          Storefront workspace board
        </h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {boardCards.map(({ status, title, detail, accent }) => (
            <li key={status} className="rounded-lg border border-white/10 bg-background p-3 text-sm">
              <p className={accent}>{status}</p>
              <p className="mt-2 font-semibold">{title}</p>
              <p className="mt-1 text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
