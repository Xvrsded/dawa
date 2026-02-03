"use client";

import { useEffect } from "react";

interface ShortcutScrollProps {
  children: React.ReactNode;
}

export default function ShortcutScroll({ children }: ShortcutScrollProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Fokus hanya untuk desktop / laptop
      if (typeof window === "undefined" || window.innerWidth < 768) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

      const containers = document.querySelectorAll<HTMLElement>(
        "[data-shortcut-scroll='true']"
      );
      if (!containers.length) return;

      const delta = 800; // pixel per langkah
      const direction = e.key === "ArrowLeft" ? -1 : 1;

      containers.forEach((el) => {
        el.scrollBy({ left: delta * direction, behavior: "smooth" });
      });
    };

    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, []);

  return <>{children}</>;
}

