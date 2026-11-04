"use client";

import { profile } from "@/data/profile";
import { GithubIcon, LeetcodeIcon, LinkedinIcon, MailIcon } from "./Icons";
import { useEffect, useState } from "react";

const NAV = ["about", "experience", "skills", "projects", "awards", "contact"];

const SOCIALS = [
  { label: "GitHub", href: profile.github, Icon: GithubIcon },
  { label: "LinkedIn", href: profile.linkedin, Icon: LinkedinIcon },
  { label: "LeetCode", href: profile.leetcode, Icon: LeetcodeIcon },
  { label: "Email", href: `mailto:${profile.email}`, Icon: MailIcon },
];

export default function Footer() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="relative z-[1] border-t border-white/5">
      <div className="mx-auto max-w-6xl px-6 pb-8 pt-14">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <a href="#top" className="font-mono text-lg text-accent">~/vp</a>
            <p className="mt-3 text-2xl font-semibold tracking-tight">{profile.name}</p>
            <p className="mt-2 max-w-xs text-sm text-muted">{profile.tagline}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 font-mono text-xs text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> open to opportunities
            </p>
          </div>

          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted">Navigate</p>
            <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm">
              {NAV.map((l) => (
                <li key={l}>
                  <a href={`#${l}`} className="text-muted transition hover:text-accent">
                    <span className="text-accent/60">/</span>{l}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted">Find me</p>
            <div className="mt-4 flex gap-3">
              {SOCIALS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith("mailto:") ? undefined : "_blank"}
                  rel="noreferrer"
                  aria-label={label}
                  title={label}
                  data-hover
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-muted transition hover:-translate-y-0.5 hover:border-accent/60 hover:text-accent"
                >
                  <Icon className="h-[18px] w-[18px]" />
                </a>
              ))}
            </div>
            <a href={`mailto:${profile.email}`} className="mt-4 block font-mono text-xs text-muted transition hover:text-accent">
              {profile.email}
            </a>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/5 pt-6 font-mono text-xs text-muted md:flex-row">
          <p>© {year} {profile.name}. All rights reserved.</p>
          <a href="#top" data-hover className="transition hover:text-accent">back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
