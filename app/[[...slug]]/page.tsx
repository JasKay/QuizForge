import { notFound } from "next/navigation";
import BuzzerRouter from "@/components/buzzer-router";
import { routeKind } from "@/lib/app-routes";

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  if (!routeKind("/" + (slug ?? []).join("/"))) notFound();
  return <BuzzerRouter />;
}
