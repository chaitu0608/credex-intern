import Link from "next/link";
import type { Metadata } from "next";
import { listPublicFixes } from "@/lib/public-fixes";

export const metadata: Metadata = {
  title: "Fixes: real problems AI builders got unstuck on | Unstuck",
  description: "Searchable fixes for Claude Code, Cursor, Lovable and Bolt problems, solved by AI or live engineers.",
};

export default async function Fixes() {
  const fixes = await listPublicFixes();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Fixes</h1>
      <p className="text-muted">Real problems builders hit, and what fixed them. Secrets are stripped; published only with the builder&apos;s OK.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {fixes.map((f) => (
          <li key={f.id}>
            <Link href={`/fixes/${f.id}`} className="block space-y-1 rounded-lg border border-line p-4 hover:bg-panel">
              <p className="text-xs text-muted">{f.tool} · {f.category}</p>
              <p className="text-sm font-medium">{f.title}</p>
              <p className="line-clamp-2 text-xs text-muted">{f.resolution}</p>
            </Link>
          </li>
        ))}
        {fixes.length === 0 && <li className="text-sm text-muted">No public fixes yet.</li>}
      </ul>
    </div>
  );
}
