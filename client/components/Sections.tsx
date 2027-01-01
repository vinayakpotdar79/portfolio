"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useAnimate, useMotionValue, useScroll, useSpring, useTransform } from "framer-motion";
import { profile } from "@/data/profile";
import { projects, type Project } from "@/data/projects";
import { CountUp, Scramble } from "./Fx";
import { find } from "@/lib/secrets";
import * as sfx from "@/lib/sfx";
import { GithubIcon, LeetcodeIcon, LinkedinIcon, MailIcon } from "./Icons";

/** A window whose three dots really work: fall, fold, bounce. */
function Window({ title, children, className = "", onClose }: { title: string; children: React.ReactNode; className?: string; onClose?: () => void }) {
  const [scope, play] = useAnimate<HTMLDivElement>();
  const [folded, setFolded] = useState(false);
  const busy = useRef(false);
  const fall = async () => {
    if (onClose) return onClose();
    if (busy.current) return;
    busy.current = true;
    find("window");
    sfx.whoosh(false);
    await play(scope.current, { rotate: [0, -3, 5], y: [0, -12, 420], opacity: [1, 1, 0] }, { duration: 0.75, ease: "easeIn" });
    await play(scope.current, { rotate: 0, y: -50 }, { duration: 0 });
    await play(scope.current, { y: 0, opacity: 1 }, { type: "spring", stiffness: 210, damping: 15, delay: 0.25 });
    busy.current = false;
  };
  const fold = () => {
    setFolded((f) => !f);
    find("window");
  };
  const bounce = () => {
    play(scope.current, { scale: [1, 1.025, 0.99, 1], rotate: [0, 0.6, -0.4, 0] }, { duration: 0.5 });
    find("window");
  };
  const dot = "group/dot -mx-[3px] grid h-7 w-6 place-items-center";
  const face = "h-2.5 w-2.5 rounded-full transition-transform duration-200 group-hover/dot:scale-150";
  return (
    <div ref={scope} className={`glass spot overflow-hidden rounded-2xl ${className}`}>
      <div className="flex items-center gap-1 border-b border-white/5 px-3 py-1">
        <button type="button" onClick={fall} aria-label={`Close ${title}`} className={dot}><span className={`${face} bg-[#ff5f57]`} /></button>
        <button type="button" onClick={fold} aria-label={`${folded ? "Unfold" : "Fold"} ${title}`} aria-expanded={!folded} className={dot}><span className={`${face} bg-[#febc2e]`} /></button>
        <button type="button" onClick={bounce} aria-label={`Bounce ${title}`} className={dot}><span className={`${face} bg-[#28c840]`} /></button>
        <span className="ml-2 font-mono text-xs text-muted">{title}</span>
      </div>
      <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${folded ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}>
        <div inert={folded} className="min-h-0 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

function Heading({ n, title }: { n: string; title: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      className="mb-8"
    >
      <p className="font-mono text-sm text-accent">{n} /</p>
      <h2 className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">
        <Scramble text={title} />
      </h2>
      <motion.div
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="mt-3 h-[2px] w-24 origin-left bg-gradient-to-r from-accent to-transparent"
      />
    </motion.div>
  );
}

function Portrait() {
  const ref = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 150, damping: 18 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 150, damping: 18 });

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const reset = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6 }}
      className="mx-auto w-full max-w-sm [perspective:1000px] md:col-span-4 md:max-w-none"
    >
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={reset}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        data-hover
        className="group relative rounded-2xl bg-gradient-to-br from-accent/70 via-accent/10 to-accent2/70 p-px shadow-[0_30px_80px_-20px_color-mix(in_srgb,var(--accent)_45%,transparent)]"
      >
        <div className={`flip ${back ? "flipped" : ""}`}>
        <div className="flip-face glass overflow-hidden rounded-2xl" aria-hidden={back}>
          <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 font-mono text-xs text-muted">~/me.jpg</span>
          </div>
          <div className="relative aspect-[4/5] overflow-hidden">
            <Image
              src="/me.jpg"
              alt={`Portrait of ${profile.name}`}
              fill
              sizes="(min-width: 768px) 360px, 90vw"
              className="object-cover transition duration-700 group-hover:scale-105"
            />
            {/* tint + fade so the bright photo sits inside the dark theme */}
            <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/10 to-transparent" />
            <div className="absolute inset-0 bg-accent/10 mix-blend-color transition duration-500 group-hover:opacity-0" />
            {/* viewfinder corners */}
            {["left-3 top-3 border-l-2 border-t-2", "right-3 top-3 border-r-2 border-t-2", "left-3 bottom-3 border-l-2 border-b-2", "right-3 bottom-3 border-r-2 border-b-2"].map((c) => (
              <span key={c} className={`absolute h-5 w-5 border-accent/80 transition-all duration-500 group-hover:h-7 group-hover:w-7 ${c}`} />
            ))}
            <div className="absolute inset-x-5 bottom-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">{profile.name}</p>
              <p className="mt-1 text-lg font-semibold text-fg">{profile.role}</p>
              <p className="mt-0.5 font-mono text-xs text-muted">📍 {profile.education.place}</p>
            </div>
          </div>
        </div>
        <div className="flip-face flip-back glass flex flex-col justify-between overflow-hidden rounded-2xl !bg-[#0b0f1a] p-7" aria-hidden={!back}>
          <p className="text-4xl font-semibold leading-none tracking-tight">{profile.name}</p>
          <dl className="space-y-4">
            {[["Right now", `${profile.experience[0].role}, ${profile.experience[0].company}`], ["Studying", profile.education.degree], ["Builds with", `${profile.skills.length} tools and counting`], ["Best result", profile.achievements[0].title]].map(([k, v]) => (
              <div key={k} className="border-t border-accent/25 pt-3"><dt className="text-sm text-accent">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        </div>
        </div>
        <button
          type="button"
          aria-label={back ? "Show the photo" : "Turn the photo over"}
          onClick={() => {
            setBack((b) => !b);
            sfx.whoosh(!back);
            find("card");
          }}
          className="absolute inset-0 rounded-2xl"
        />
      </motion.div>
    </motion.div>
  );
}

export function About() {
  return (
    <section id="about" className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <Heading n="01" title="About" />
      <div className="grid items-start gap-6 md:grid-cols-12">
        <Portrait />
        <div className="space-y-6 md:col-span-8">
        <Window title="whoami.sh">
          <div className="space-y-4 p-6 text-lg leading-relaxed text-fg/90">
            {profile.about.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Window>
        <div className="grid grid-cols-2 gap-4">
          {profile.stats.map(({ value, suffix, label }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, type: "spring", damping: 18 }}
              whileHover={{ y: -5, rotate: i % 2 ? 1.5 : -1.5 }}
              className="glass spot flex flex-col justify-center rounded-2xl p-5"
            >
              <span className="text-gradient text-4xl font-semibold">
                <CountUp to={value} suffix={suffix} decimals={value % 1 ? 2 : 0} />
              </span>
              <span className="mt-1 font-mono text-xs text-muted">{label}</span>
            </motion.div>
          ))}
        </div>
        </div>
      </div>
    </section>
  );
}

export function Experience() {
  const edu = profile.education;
  const rail = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start 65%", "end 65%"] });
  const grow = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const tip = useTransform(grow, (v) => `${v * 100}%`);
  return (
    <section id="experience" className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <Heading n="02" title="Experience" />
      <div ref={rail} className="relative space-y-6 border-l border-accent/20 pl-6 md:pl-8">
        {/* the line fills as you read */}
        <motion.span aria-hidden style={{ scaleY: grow }} className="absolute -left-px top-0 !mt-0 h-full w-[2px] origin-top bg-gradient-to-b from-accent to-accent2" />
        <motion.span aria-hidden style={{ top: tip }} className="absolute -left-[5px] z-[1] !mt-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white shadow-[0_0_18px_5px_var(--accent)]" />
        {profile.experience.map((e) => (
          <motion.div
            key={e.company}
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            className="relative"
          >
            <span className="absolute -left-[31px] top-6 h-3 w-3 rounded-full bg-accent shadow-[0_0_0_5px_color-mix(in_srgb,var(--accent)_20%,transparent)] md:-left-[39px]" />
            <Window title={`~/experience/${e.company.toLowerCase().replace(/\s+/g, "-")}`}>
              <div className="space-y-4 p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-2xl font-semibold">{e.role}</h3>
                    <p className="text-accent">{e.company}</p>
                    <a href={e.website} target="_blank" rel="noreferrer" className="font-mono text-xs text-muted transition hover:text-accent">
                      {e.website.replace("https://", "")} ↗
                    </a>
                  </div>
                  <span className="font-mono text-xs text-muted">{e.period}</span>
                </div>
                <ul className="space-y-2 text-fg/90">
                  {e.points.map((pt) => (
                    <li key={pt} className="group/li flex gap-2">
                      <span className="text-accent transition-transform duration-300 group-hover/li:translate-x-1">▹</span>
                      {pt}
                    </li>
                  ))}
                </ul>
                <div className="grid gap-3 sm:grid-cols-2">
                  {e.projects.map((p) => (
                    <div key={p.name} className="spot rounded-xl border border-white/10 bg-white/[0.03] p-4 transition duration-300 hover:-translate-y-1 hover:border-accent/50 sm:first:col-span-2">
                      <h4 className="font-semibold">{p.name}</h4>
                      <p className="mt-1 text-sm text-muted">{p.summary}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {e.stack.map((s) => (
                    <span key={s} className="rounded-md bg-accent/10 px-2.5 py-1 font-mono text-xs text-accent">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </Window>
          </motion.div>
        ))}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          className="relative"
        >
          <span className="absolute -left-[31px] top-6 h-3 w-3 rounded-full bg-accent2 md:-left-[39px]" />
          <Window title="~/education">
            <div className="flex flex-wrap items-baseline justify-between gap-2 p-6">
              <div>
                <h3 className="text-xl font-semibold">{edu.school}</h3>
                <p className="text-muted">{edu.degree}</p>
                <p className="mt-1 font-mono text-xs text-accent">{edu.note}</p>
              </div>
              <div className="text-right font-mono text-xs text-muted">
                <p>{edu.period}</p>
                <p>{edu.place}</p>
              </div>
            </div>
          </Window>
        </motion.div>
      </div>
    </section>
  );
}

export function Awards() {
  return (
    <section id="awards" className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <Heading n="05" title="Achievements" />
      <div className="grid gap-6 md:grid-cols-3">
        {profile.achievements.map((a, i) => (
          <motion.div
            key={a.title}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ y: -6 }}
            className="glass spot shine group rounded-2xl p-6"
          >
            <div className="flex items-center justify-between font-mono text-xs text-muted">
              <span className="text-accent"><span className="inline-block transition-transform duration-700 group-hover:rotate-[216deg] group-hover:scale-150">★</span> {i === 0 ? "1st place" : i === 1 ? "runner-up" : "top 10"}</span>
              <span>{a.year}</span>
            </div>
            <h3 className="mt-3 text-lg font-semibold">{a.title}</h3>
            <p className="mt-2 text-sm text-muted">{a.detail}</p>
          </motion.div>
        ))}
      </div>
      <p className="mb-3 mt-10 font-mono text-xs uppercase tracking-widest text-accent">Certifications</p>
      <div className="grid gap-3 md:grid-cols-2">
        {profile.certifications.map((c) => (
          <div key={c.title} className="glass spot flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition duration-300 hover:translate-x-1.5">
            <span className="text-sm">{c.title}</span>
            <span className="shrink-0 font-mono text-xs text-muted">{c.by}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const inProjects = (skill: string) => {
  const tag = skill === "Tailwind CSS" ? "Tailwind" : skill;
  return { tag, n: projects.filter((p) => p.stack.includes(tag)).length };
};

/** A skill used in a project takes you to those projects. */
function Skill({ name, i }: { name: string; i: number }) {
  const { tag, n } = inProjects(name);
  const look = "rounded-lg border border-accent/30 bg-accent/10 px-4 py-2 font-mono text-sm text-accent";
  const move = {
    initial: { opacity: 0, y: 14, scale: 0.8 },
    whileInView: { opacity: 1, y: 0, scale: 1 },
    viewport: { once: true },
    transition: { delay: i * 0.07, type: "spring", damping: 14 },
    whileHover: { scale: 1.12, rotate: -3, y: -3 },
    whileTap: { scale: 0.92 },
  } as const;
  if (!n) return <motion.span data-hover {...move} className={look}>{name}</motion.span>;
  return (
    <motion.button
      type="button"
      {...move}
      title={`See ${n} project${n > 1 ? "s" : ""} with ${name}`}
      onClick={() => {
        window.dispatchEvent(new CustomEvent("filter-projects", { detail: tag }));
        document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
      }}
      className={`${look} flex items-center gap-2 hover:border-accent`}
    >
      {name}
      <span className="rounded-full bg-accent/20 px-1.5 text-xs">{n}</span>
    </motion.button>
  );
}

export function Skills() {
  const groups = Array.from(new Set(profile.skills.map((s) => s.group)));
  return (
    <section id="skills" className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <Heading n="03" title="Stack" />
      <div className="grid gap-6 md:grid-cols-2">
        {groups.map((g) => (
          <Window key={g} title={`~/stack/${g.toLowerCase()}`}>
            <div className="flex flex-wrap gap-3 p-6">
              {profile.skills
                .filter((s) => s.group === g)
                .map((s, i) => (
                  <Skill key={s.name} name={s.name} i={i} />
                ))}
            </div>
          </Window>
        ))}
      </div>
    </section>
  );
}

function ScreenshotFrame({ src, scene, alt }: { src?: string; scene?: string; alt: string }) {
  if (!src && scene)
    return (
      <Image src={scene} alt={alt.replace(/ screenshot.*/, "'s landmark in the 3D world")} width={1280} height={800} sizes="(min-width: 1024px) 370px, 92vw" className="aspect-[16/10.4] w-full rounded-xl object-cover" />
    );
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
      <div className="flex items-center gap-1.5 border-b border-white/5 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-white/20" />
        <span className="h-2 w-2 rounded-full bg-white/20" />
        <span className="h-2 w-2 rounded-full bg-white/20" />
        <span className="ml-2 h-4 flex-1 rounded bg-white/5" />
      </div>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="aspect-video w-full object-cover object-top" />
      ) : (
        <div className="grid aspect-video place-items-center bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(255,255,255,0.02)_10px,rgba(255,255,255,0.02)_20px)] font-mono text-xs text-muted">
          {alt.replace(" screenshot", "")}
        </div>
      )}
    </div>
  );
}

function Card({ p, idx, onOpen }: { p: Project; idx: number; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const tilt = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(0)`;
  };
  const reset = () => ref.current && (ref.current.style.transform = "");
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ delay: (idx % 3) * 0.1, duration: 0.5, layout: { type: "spring", stiffness: 260, damping: 28 } }}
    >
      <button
        ref={ref}
        onClick={onOpen}
        onMouseMove={tilt}
        onMouseLeave={reset}
        data-hover
        className="glass spot group block w-full rounded-2xl p-4 text-left transition-[transform,border-color] duration-200 hover:border-accent/50"
      >
        <ScreenshotFrame src={p.screenshots[0]} scene={p.scene} alt={`${p.title} screenshot`} />
        <div className="flex items-start justify-between gap-3 px-1 pt-4">
          <h3 className="text-xl font-semibold">{p.title}</h3>
          <span className="font-mono text-xs text-accent opacity-0 transition group-hover:opacity-100">open →</span>
        </div>
        <p className="mt-1 px-1 text-sm text-muted">{p.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-2 px-1">
          {p.stack.map((s) => (
            <span key={s} className="rounded-md bg-white/5 px-2 py-1 font-mono text-[11px] text-muted">
              {s}
            </span>
          ))}
        </div>
      </button>
      <a href={`/world#${p.slug}`} className="mt-3 inline-flex min-h-11 items-center px-5 font-medium text-accent underline decoration-accent/40 underline-offset-4 transition hover:decoration-accent">
        See {p.title} in the 3D world
      </a>
    </motion.div>
  );
}

function Modal({ p, onClose }: { p: Project; onClose: () => void }) {
  const [shot, setShot] = useState(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    sfx.whoosh(true);
    return () => {
      sfx.whoosh(false);
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      data-lenis-prevent
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ y: 40, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 30, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-3xl"
      >
        <Window title={`~/projects/${p.slug}`} className="!bg-[#0b0f1a]" onClose={onClose}>
          <div className="max-h-[80vh] space-y-6 overflow-y-auto p-6" data-lenis-prevent>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-3xl font-semibold">{p.title}</h3>
                <p className="mt-1 text-muted">{p.tagline}</p>
              </div>
              <button onClick={onClose} className="font-mono text-sm text-muted hover:text-fg">
                [esc]
              </button>
            </div>

            <div>
              <ScreenshotFrame src={p.screenshots[shot]} scene={p.scene} alt={`${p.title} screenshot ${shot + 1}`} />
              {p.screenshots.length > 1 && (
                <div className="mt-3 flex gap-2">
                  {p.screenshots.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setShot(i)}
                      className={`h-1.5 flex-1 rounded ${i === shot ? "bg-accent" : "bg-white/10"}`}
                      aria-label={`Screenshot ${i + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-mono text-xs uppercase tracking-widest text-accent">Problem</h4>
              <p className="mt-2 text-fg/90">{p.problem}</p>
            </div>
            <div>
              <h4 className="font-mono text-xs uppercase tracking-widest text-accent">Features</h4>
              <ul className="mt-2 space-y-1.5 text-fg/90">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-accent">▹</span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.stack.map((s) => (
                <span key={s} className="rounded-md bg-accent/10 px-2.5 py-1 font-mono text-xs text-accent">
                  {s}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 font-mono text-sm">
              {p.live && (
                <a href={p.live} target="_blank" rel="noreferrer" className="rounded-full bg-accent px-5 py-2.5 font-medium text-black">
                  Live demo ↗
                </a>
              )}
              <a href={p.repo} target="_blank" rel="noreferrer" className="glass rounded-full px-5 py-2.5 hover:border-accent/60">
                Source on GitHub ↗
              </a>
            </div>
          </div>
        </Window>
      </motion.div>
    </motion.div>
  );
}

export function Projects() {
  const [open, setOpen] = useState<Project | null>(null);
  const [filter, setFilter] = useState("All");
  const tags = ["All", ...Array.from(new Set(projects.flatMap((p) => p.stack)))];
  const list = filter === "All" ? projects : projects.filter((p) => p.stack.includes(filter));

  useEffect(() => {
    const h = (e: Event) => {
      const slug = (e as CustomEvent<string>).detail;
      setOpen(projects.find((p) => p.slug === slug) ?? null);
    };
    const pick = (e: Event) => setFilter((e as CustomEvent<string>).detail);
    window.addEventListener("open-project", h);
    window.addEventListener("filter-projects", pick);
    return () => {
      window.removeEventListener("open-project", h);
      window.removeEventListener("filter-projects", pick);
    };
  }, []);

  return (
    <section id="projects" className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <Heading n="04" title="Projects" />
      <div className="mb-8 flex flex-wrap gap-2 font-mono text-xs">
        {tags.map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            aria-pressed={filter === t}
            className={`relative rounded-full border px-3 py-1.5 transition-colors ${
              filter === t ? "border-accent text-accent" : "border-white/10 text-muted hover:text-fg"
            }`}
          >
            {filter === t && <motion.span layoutId="filter-pill" className="absolute inset-0 rounded-full bg-accent/20" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
            <span className="relative">{t}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {list.map((p, i) => (
          <Card key={p.slug} p={p} idx={i} onOpen={() => setOpen(p)} />
        ))}
      </div>
      <AnimatePresence>{open && <Modal p={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}

export function Contact() {
  const links = [
    { name: "GitHub", handle: `@${profile.handle}`, href: profile.github, Icon: GithubIcon },
    { name: "LinkedIn", handle: "Vinayak Potdar", href: profile.linkedin, Icon: LinkedinIcon },
    { name: "LeetCode", handle: `@${profile.handle}`, href: profile.leetcode, Icon: LeetcodeIcon },
    { name: "Email", handle: profile.email, href: `mailto:${profile.email}`, Icon: MailIcon },
  ];
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${api}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      setForm({ name: "", email: "", message: "" });
      setTimeout(() => setStatus("idle"), 5000);
    } catch {
      setStatus("error");
    }
  };
  const field =
    "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 font-sans text-sm text-fg outline-none transition placeholder:text-muted/60 focus:border-accent/60";

  return (
    <section id="contact" className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pt-16">
      <Heading n="06" title="Contact" />
      <div className="grid gap-6 md:grid-cols-5">
        <div className="space-y-4 md:col-span-2">
          <p className="text-muted">
            Have an idea, an internship, or an opening? I usually reply within a day. Reach out on any of these, or send a message.
          </p>
          <div className="grid gap-3">
            {links.map((l) => (
              <a
                key={l.name}
                href={l.href}
                target={l.href.startsWith("mailto:") ? undefined : "_blank"}
                rel="noreferrer"
                data-hover
                className="glass spot group flex items-center gap-4 rounded-xl px-4 py-3 transition hover:border-accent/50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 font-mono text-sm text-accent">
                  <l.Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{l.name}</span>
                  <span className="block truncate font-mono text-xs text-muted">{l.handle}</span>
                </span>
                <span className="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent">↗</span>
              </a>
            ))}
          </div>
        </div>

        <Window title="send-message.sh" className="md:col-span-3">
          <form onSubmit={send} className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 font-mono text-xs text-muted transition-colors focus-within:text-accent">
                name
                <input required value={form.name} onChange={set("name")} placeholder="Your name" className={field} />
              </label>
              <label className="block space-y-1.5 font-mono text-xs text-muted transition-colors focus-within:text-accent">
                email
                <input required type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" className={field} />
              </label>
            </div>
            <label className="block space-y-1.5 font-mono text-xs text-muted transition-colors focus-within:text-accent">
              message
              <textarea required rows={6} value={form.message} onChange={set("message")} placeholder="Tell me what you're building..." className={`${field} resize-none`} />
            </label>
            <button
              type="submit"
              disabled={status === "sending"}
              data-hover
              className="group relative flex items-center gap-2.5 rounded-full border border-accent/50 bg-accent/15 px-6 py-2.5 font-mono text-sm text-accent transition hover:bg-accent/25 active:scale-95"
            >
              {status === "sending" ? "$ sending..." : "send message"}
              {/* the plane leaves when the message does */}
              <motion.svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="currentColor"
                animate={status === "sent" ? { x: [0, -8, 420], y: [0, 4, -190], rotate: [0, 8, -14], opacity: [1, 1, 0] } : status === "sending" ? { x: [0, 3, 0], y: [0, -2, 0] } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
                transition={status === "sent" ? { duration: 1.1, ease: "easeIn", times: [0, 0.2, 1] } : status === "sending" ? { duration: 0.5, repeat: Infinity } : { duration: 0.3 }}
              >
                <path d="M2 21 23 12 2 3v7l14 2-14 2z" />
              </motion.svg>
            </button>
            {status === "sent" && (
              <p role="status" className="font-mono text-sm text-[#28c840]">
                ✓ Message sent. Thanks for reaching out, I'll get back to you soon!
              </p>
            )}
            {status === "error" && (
              <p role="alert" className="font-mono text-sm text-[#ff5f57]">
                ✗ Couldn't send your message. Please try again, or email me directly.
              </p>
            )}
          </form>
        </Window>
      </div>
      <p className="mt-10 text-center font-mono text-xs text-muted">
        Press <kbd className="rounded border border-white/15 px-1.5">Ctrl K</kbd> for the command palette or{" "}
        <kbd className="rounded border border-white/15 px-1.5">`</kbd> for the terminal. Six things are hidden on this page.
      </p>
    </section>
  );
}
