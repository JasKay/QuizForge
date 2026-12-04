"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import BuzzerApp from "./buzzer-app";
import { TriviaClanLogo } from "./buzzer-shell";
import Workspace from "./workspace";
import { useAppViewport } from "./viewport-pages";
export default function BuzzerRouter() {
  useAppViewport();
  const path = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const publicPaths = ["/", "/welcome", "/login", "/signup", "/onboarding"];
  const needsAccount = !publicPaths.includes(path);

  useEffect(() => {
    if (!isPending && !user && needsAccount) router.replace("/signup");
  }, [isPending, user, needsAccount, router]);

  if (isPending || (!user && needsAccount))
    return (
      <div className="buzzer-app bz-loading" role="status">
        <TriviaClanLogo />
        <p>{isPending ? "Getting things ready…" : "Create an account to continue…"}</p>
      </div>
    );

  return [
    "/",
    "/welcome",
    "/learn",
    "/home",
    "/play",
    "/teams",
    "/mastery",
    "/login",
    "/signup",
    "/account",
    "/dashboard",
    "/onboarding",
  ].includes(path) ? (
    <BuzzerApp />
  ) : (
    <Workspace />
  );
}
