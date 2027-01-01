"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { profile } from "@/data/profile";
import { find, sail, SECRETS } from "@/lib/secrets";
import { projects } from "@/data/projects";

const goto = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
const openProject = (slug: string) => {
  goto("projects");
  window.dispatchEvent(new CustomEvent("open-project", { detail: slug }));
};
const setAccent = (a: string) => {
  document.documentElement.dataset.accent = a;
  localStorage.setItem("accent", a);
};

type Cmd = { label: string; run: () => void };

const enterWorld = () => window.location.assign("/world");

const COMMANDS: Cmd[] = [
  { label: "Enter the 3D world", run: enterWorld },
  ...["about", "skills", "projects", "contact"].map((s) => ({ label: `Go to ${s}`, run: () => goto(s) })),
  ...projects.map((p) => ({ label: `Open project: ${p.title}`, run: () => openProject(p.slug) })),
  { label: "Accent: cyan", run: () => setAccent("cyan") },
  { label: "Accent: green", run: () => setAccent("green") },
  { label: "Accent: pink", run: () => setAccent("pink") },
  { label: "Accent: violet", run: () => setAccent("violet") },
  { label: "Open GitHub", run: () => window.open(profile.github, "_blank") },
  { label: "Open LinkedIn", run: () => window.open(profile.linkedin, "_blank") },
  { label: "Open LeetCode", run: () => window.open(profile.leetcode, "_blank") },
];

function Palette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const items = COMMANDS.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const o = () => setOpen(true);
    window.addEventListener("keydown", k);
    window.addEventListener("open-palette", o);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("open-palette", o);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQ("");
      setI(0);
    }
  }, [open]);

  const run = (c?: Cmd) => {
    if (!c) return;
    setOpen(false);
    setTimeout(c.run, 150);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[85] flex items-start justify-center bg-black/60 px-4 pt-[18vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ y: -12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-lg overflow-hidden rounded-2xl !bg-[#0b0f1a]"
          >
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setI(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") setI((v) => Math.min(v + 1, items.length - 1));
                if (e.key === "ArrowUp") setI((v) => Math.max(v - 1, 0));
                if (e.key === "Enter") run(items[i]);
              }}
              placeholder="Type a command…"
              className="w-full border-b border-white/10 bg-transparent px-5 py-4 font-mono text-sm outline-none placeholder:text-muted"
            />
            <ul className="max-h-72 overflow-y-auto p-2" data-lenis-prevent>
              {items.map((c, n) => (
                <li key={c.label}>
                  <button
                    onMouseEnter={() => setI(n)}
                    onClick={() => run(c)}
                    className={`w-full rounded-lg px-3 py-2 text-left font-mono text-sm ${
                      n === i ? "bg-accent/15 text-accent" : "text-muted"
                    }`}
                  >
                    {c.label}
                  </button>
                </li>
              ))}
              {!items.length && <li className="px-3 py-2 font-mono text-sm text-muted">no matches</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Terminal() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<string[]>(["Type `help` for commands."]);
  const [v, setV] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.tagName === "INPUT";
      if (e.key === "`" && !typing) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const toggle = () => setOpen((o) => !o);
    window.addEventListener("keydown", k);
    window.addEventListener("toggle-terminal", toggle);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("toggle-terminal", toggle);
    };
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView();
  }, [lines, open]);

  const exec = (raw: string) => {
    const [cmd, ...args] = raw.trim().split(/\s+/);
    const out: string[] = [`$ ${raw}`];
    switch (cmd) {
      case "help":
        out.push("help  whoami  world  projects  open <slug>(Kavachx)   goto <section>  accent <cyan|green|pink|violet>  sudo hire-me  secrets  clear  exit");
        break;
      case "whoami":
        out.push(`${profile.name}, ${profile.role} `, profile.tagline);
        break;
      case "world":
        enterWorld();
        break;
      case "projects":
        projects.forEach((p) => out.push(`${p.slug.padEnd(16)} ${p.tagline}`));
        break;
      case "open":
        if (projects.some((p) => p.slug === args[0])) {
          setOpen(false);
          setTimeout(() => openProject(args[0]), 150);
        } else out.push(`no such project: ${args[0] ?? ""}`);
        break;
      case "goto":
        goto(args[0]);
        setOpen(false);
        break;
      case "accent":
        setAccent(args[0] ?? "cyan");
        break;
      case "sudo":
        out.push(args.join(" ") === "hire-me" ? `Permission granted. Emailing ${profile.email} ...` : "permission denied");
        if (args.join(" ") === "hire-me") window.location.href = `mailto:${profile.email}`;
        break;
      case "secrets":
        SECRETS.forEach((s) => out.push(`?  ${s.hint}`));
        break;
      case "sail":
      case "float":
        out.push("Anchors up.");
        sail(5);
        find("sail");
        break;
      case "clear":
        setLines([]);
        return;
      case "exit":
        setOpen(false);
        break;
      case "":
        break;
      default:
        out.push(`command not found: ${cmd}`);
    }
    setLines((l) => [...l, ...out]);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ y: "-100%" }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ type: "spring", damping: 30, stiffness: 260 }}
          className="fixed inset-x-0 top-0 z-[88] h-[45vh] border-b border-accent/40 bg-[#05070d]/95 p-5 font-mono text-sm backdrop-blur"
        >
          <div className="h-full overflow-y-auto" data-lenis-prevent>
            {lines.map((l, n) => (
              <div key={n} className="whitespace-pre-wrap text-fg/90">{l}</div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                exec(v);
                setV("");
              }}
              className="flex gap-2"
            >
              <span className="text-accent">$</span>
              <input
                autoFocus
                value={v}
                onChange={(e) => setV(e.target.value)}
                className="flex-1 bg-transparent outline-none"
                spellCheck={false}
              />
            </form>
            <div ref={end} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Konami() {
  useEffect(() => {
    const seq = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
    let n = 0;
    const k = (e: KeyboardEvent) => {
      n = e.key === seq[n] ? n + 1 : e.key === seq[0] ? 1 : 0;
      if (n === seq.length) {
        n = 0;
        const all = ["cyan", "green", "pink", "violet"];
        let i = 0;
        const id = setInterval(() => {
          setAccent(all[i++ % all.length]);
          if (i > 12) clearInterval(id);
        }, 150);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return null;
}

export default function Console() {
  return (
    <>
      <Palette />
      <Terminal />
      <Konami />
    </>
  );
}
