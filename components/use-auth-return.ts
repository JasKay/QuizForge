"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function useAuthReturn() {
  const path = usePathname();
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => setNext(new URLSearchParams(window.location.search).get("next")), [path]);
  return next;
}
