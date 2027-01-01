"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { profile } from "@/data/profile";
import { BOAT, find, SECRETS, sparks, useSecrets, waveName } from "@/lib/secrets";

/** Respects "reduce motion" for every framer animation inside. */
export function Calm({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const setGold = (on: boolean) => {
  const d = document.documentElement.dataset;
  if (on) {
    d.accent = "gold";
    localStorage.setItem("accent", "gold");
  } else {
    delete d.accent;
    localStorage.removeItem("accent");
  }
};

/** Counter for what has been found. Stays away until the first find. */
export default function Secrets() {
  const found = useSecrets();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const first = profile.name.split(" ")[0].toLowerCase();
    let typed = "";
    let hide: ReturnType<typeof setTimeout>;
    const title = document.title;
    const key = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName) || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-first.length);
      if (typed !== first) return;
      typed = "";
      document.getElementById("top")?.scrollIntoView({ behavior: "smooth" });
      setTimeout(waveName, 500);
      find("name");
    };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest?.("a,button")) sparks(e.clientX, e.clientY);
    };
    const got = (e: Event) => {
      const s = SECRETS.find((x) => x.id === (e as CustomEvent<string>).detail);
      if (!s) return;
      setToast(s.found);
      clearTimeout(hide);
      hide = setTimeout(() => setToast(null), 3200);
    };
    const tab = () => void (document.title = document.hidden ? "Your boat is waiting" : title);
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    window.addEventListener("secret-found", got);
    document.addEventListener("visibilitychange", tab);
    return () => {
      clearTimeout(hide);
      window.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
      window.removeEventListener("secret-found", got);
      document.removeEventListener("visibilitychange", tab);
    };
  }, []);

  const all = found.length === SECRETS.length;
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[55] flex w-[min(21rem,calc(100vw-2rem))] flex-col items-end gap-3 md:left-4 md:right-auto md:items-start">
      <AnimatePresence>
        {open && (
          <motion.section
            key="list"
            aria-label="Hidden things"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            className="glass pointer-events-auto w-full origin-bottom-right md:origin-bottom-left rounded-2xl !bg-[#0b0f1a] p-5"
          >
            <h2 className="text-lg font-semibold">{all ? "You found everything" : "Hidden on this page"}</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {SECRETS.map((s) => {
                const ok = found.includes(s.id);
                return (
                  <li key={s.id} className="flex gap-3">
                    <svg viewBox="0 0 20 20" aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="10" cy="10" r="8" opacity={ok ? 1 : 0.4} />
                      {ok && <motion.path d="M6 10.5l2.8 2.8L14.5 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} />}
                    </svg>
                    <span className={ok ? "text-fg" : "text-muted"}>{ok ? s.found : s.hint}</span>
                  </li>
                );
              })}
            </ul>
            {all && (
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <button onClick={() => setGold(true)} className="min-h-11 rounded-full bg-[#ffc861] px-5 font-semibold text-black">Turn the page gold</button>
                <button onClick={() => setGold(false)} className="min-h-11 rounded-full border border-white/20 px-5">Lavender</button>
              </div>
            )}
          </motion.section>
        )}
        {toast && !open && (
          <motion.p key={toast} role="status" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="glass rounded-2xl !bg-[#0b0f1a] px-4 py-3 text-sm font-medium">
            {toast}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {found.length > 0 && (
          <motion.button
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -3 }}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={`Hidden things: ${found.length} of ${SECRETS.length} found`}
            className="glass pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-full !bg-[#0b0f1a] px-4 text-sm font-semibold"
          >
            <motion.span key={found.length} className="block w-7" animate={{ rotate: [0, -14, 10, -5, 0], y: [0, -5, 0] }} transition={{ duration: 0.8 }} dangerouslySetInnerHTML={{ __html: BOAT }} />
            {found.length}/{SECRETS.length}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
