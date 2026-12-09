import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col">{children}</div>;
}
