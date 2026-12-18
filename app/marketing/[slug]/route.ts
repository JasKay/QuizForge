import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-static";
const pages = new Set(["index", "schools", "companies", "players", "organisations", "solutions", "how-it-works", "pricing", "resources", "partnerships"]);

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = slug.replace(/\.html$/, "");
  if (!slug.endsWith(".html") || !pages.has(name)) return new Response("Not found", { status: 404 });
  const html = await readFile(path.join(process.cwd(), "public", "marketing", name + ".html"), "utf8");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
