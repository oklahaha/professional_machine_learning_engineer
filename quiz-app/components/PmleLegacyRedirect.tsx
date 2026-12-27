"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps old `/pmle?q=...&s=...` deep-link bookmarks working now that `/pmle` is the hub
 * and the quiz lives at `/pmle/quiz`.
 */
export default function PmleLegacyRedirect() {
  const router = useRouter();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("q") || params.has("s")) {
      router.replace(`/pmle/quiz${window.location.search}`);
    }
  }, [router]);
  return null;
}
