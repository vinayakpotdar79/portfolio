"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { projects } from "@/data/projects";
import * as sfx from "@/lib/sfx";
import { STOPS, travel, type Stop } from "./state";

const ext = { target: "_blank", rel: "noreferrer" } as const;

function List({ items }: { items: string[] }) {
  return <ul className="space-y-2.5">{items.map((t) => <li key={t} className="border-t border-[#171a2b]/15 pt-2.5">{t}</li>)}</ul>;
}

function ProjectBody({ slug }: { slug: string }) {
  const p = projects.find((x) => x.slug === slug);
  if (!p) return null;
  return (
    <>
      {p.screenshots[0] && (
        <Image src={p.screenshots[0]} alt={`${p.title} in the browser`} width={1440} height={900} sizes="(min-width: 768px) 520px, 92vw" className="w-full rounded-xl" />
      )}
      <p className="mt-6">{p.problem}</p>
      <h3>What it does</h3>
      <List items={p.features} />
      <h3>Built with</h3>
      <p>{p.stack.join(", ")}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {p.live && <a href={p.live} {...ext} className="pill pill-dark">Open live demo</a>}
        <a href={p.repo} {...ext} className="pill pill-line">View source</a>
      </div>
    </>
  );
}

function ContactBody() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${api}/api/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      setForm({ name: "", email: "", message: "" });
    } catch {
      setStatus("error");
    }
  };
  return (
    <>
      <p>Have an idea, an internship or an opening? I usually reply within a day.</p>
      <form onSubmit={send} className="mt-6 space-y-4">
        <label className="block font-semibold">Name<input required autoComplete="name" value={form.name} onChange={set("name")} className="input" /></label>
        <label className="block font-semibold">Email<input required type="email" autoComplete="email" value={form.email} onChange={set("email")} className="input" /></label>
        <label className="block font-semibold">Message<textarea required rows={4} value={form.message} onChange={set("message")} className="input resize-y" /></label>
        <button disabled={status === "sending"} className="pill pill-dark disabled:opacity-60">{status === "sending" ? "Sending" : "Send message"}</button>
        <div aria-live="polite" className="font-semibold">
          {status === "sent" && <p className="text-[#17663c]">Message sent. I&apos;ll get back to you soon.</p>}
          {status === "error" && <p className="text-[#b3261e]">Your message didn&apos;t send. Try again, or email me directly.</p>}
        </div>
      </form>
      <h3>Elsewhere</h3>
      <ul className="space-y-1">
        <li><a className="ink-link break-all" href={`mailto:${profile.email}`}>{profile.email}</a></li>
        <li><a className="ink-link" href={profile.linkedin} {...ext}>LinkedIn</a></li>
        <li><a className="ink-link" href={profile.github} {...ext}>GitHub</a></li>
        <li><a className="ink-link" href={profile.leetcode} {...ext}>LeetCode</a></li>
      </ul>
    </>
  );
}

function Body({ stop }: { stop: Stop }) {
  const job = profile.experience[0];
  const edu = profile.education;
  switch (stop.id) {
    case "about":
      return (
        <>
          <Image src="/me.jpg" alt={`Portrait of ${profile.name}`} width={900} height={1125} sizes="(min-width: 768px) 520px, 92vw" className="aspect-[5/4] w-full rounded-xl object-cover object-[50%_22%]" />
          <div className="mt-6 space-y-4">{profile.about.map((p) => <p key={p}>{p}</p>)}</div>
          <h3>Education</h3>
          <p><b>{edu.degree}</b><br />{edu.school}, {edu.place}<br />{edu.period}. {edu.note}</p>
        </>
      );
    case "colab":
      return (
        <>
          <p className="text-lg"><b>{job.role}, {job.company}</b><br />{job.period}, <a className="ink-link" href={job.website} {...ext}>{job.website.replace("https://", "")}</a></p>
          <h3>The five towers</h3>
          <ul className="space-y-2.5">
            {job.projects.map((p) => <li key={p.name} className="border-t border-[#171a2b]/15 pt-2.5"><b>{p.name}.</b> {p.summary}</li>)}
          </ul>
          <h3>What I did</h3>
          <List items={job.points} />
          <h3>Built with</h3>
          <p>{job.stack.join(", ")}</p>
        </>
      );
    case "skills": {
      const groups = Array.from(new Set(profile.skills.map((s) => s.group)));
      return <>{groups.map((g) => <div key={g}><h3>{g}</h3><p>{profile.skills.filter((s) => s.group === g).map((s) => s.name).join(", ")}</p></div>)}</>;
    }
    case "awards":
      return (
        <>
          <ul className="space-y-4">
            {profile.achievements.map((a) => <li key={a.title} className="border-t border-[#171a2b]/15 pt-4"><b className="text-lg">{a.title}</b>, {a.year}<br />{a.detail}</li>)}
          </ul>
          <h3>Certifications</h3>
          <List items={profile.certifications.map((c) => `${c.title}, ${c.by}`)} />
        </>
      );
    case "contact":
      return <ContactBody />;
    default:
      return <ProjectBody slug={stop.id} />;
  }
}

export default function Panel({ index, onClose }: { index: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = index >= 0;
  const stop = open ? STOPS[index] : null;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      d.showModal();
      d.scrollTop = 0;
      sfx.whoosh(true);
    } else if (d.open) {
      d.close();
      sfx.whoosh(false);
    }
  }, [open, index]);
  return (
    <dialog ref={ref} aria-labelledby="panel-title" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className="panel">
      {stop && (
        <div className="p-6 md:p-10">
          <div className="flex items-start justify-between gap-6">
            <h2 id="panel-title" className="text-5xl font-bold leading-[0.95] tracking-[-0.04em]">{stop.name}</h2>
            <button onClick={onClose} className="ink-link min-h-11 shrink-0 font-semibold">Close</button>
          </div>
          <div className="panel-body mt-7"><Body stop={stop} /></div>
          {index < STOPS.length - 1 && (
            <p className="mt-10 border-t border-[#171a2b]/15 pt-5">
              <button onClick={() => travel(index + 1)} className="ink-link min-h-11 font-semibold">Go to {STOPS[index + 1].name}</button>
            </p>
          )}
        </div>
      )}
    </dialog>
  );
}
