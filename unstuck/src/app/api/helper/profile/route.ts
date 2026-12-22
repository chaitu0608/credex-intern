import { NextResponse } from "next/server";
import { currentUser, saveHelperProfile } from "@/lib/auth";
import { CATEGORIES } from "@/lib/decide";

const TOOLS = ["Claude Code", "Cursor", "Lovable", "Bolt", "Replit", "v0", "Windsurf", "Codex"];
const ALLOWED = new Set([...TOOLS, ...Object.keys(CATEGORIES)].map((s) => s.toLowerCase()));

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { displayName?: string; skills?: unknown; bio?: string };
  const displayName = (b.displayName ?? "").trim().slice(0, 40);
  if (displayName.length < 2) return NextResponse.json({ error: "Pick a display name" }, { status: 400 });
  const skills = Array.isArray(b.skills)
    ? [...new Set(b.skills.filter((s): s is string => typeof s === "string").map((s) => s.toLowerCase()))].filter((s) => ALLOWED.has(s))
    : [];
  await saveHelperProfile(user.id, { displayName, skills, bio: (b.bio ?? "").trim().slice(0, 300) });
  return NextResponse.json({ ok: true });
}
