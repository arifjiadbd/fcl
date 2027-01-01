"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* পুরনো /bn লিংক — মেইন হোমে বাংলা মোডে পাঠায় (EN | বাংলা toggle) */
export default function BnRedirect() {
  const router = useRouter();
  useEffect(() => {
    try {
      localStorage.setItem("fcl-lang", "bn");
    } catch {}
    router.replace("/?lang=bn");
  }, [router]);
  return (
    <main style={{ padding: 40, textAlign: "center" }}>
      <p>বাংলা হোমে নিয়ে যাওয়া হচ্ছে…</p>
    </main>
  );
}
