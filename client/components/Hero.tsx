"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useRef } from "react";
import { motion } from "framer-motion";
import { profile } from "@/data/profile";
import { WorldButton } from "./WorldButton";
import { find, sparks, waveName } from "@/lib/secrets";
import { HoverLetters, Magnetic } from "./Fx";
import { GithubIcon, LeetcodeIcon, LinkedinIcon } from "./Icons";

const SOCIALS = [
  { label: "GitHub", href: profile.github, Icon: GithubIcon },
  { label: "LinkedIn", href: profile.linkedin, Icon: LinkedinIcon },
  { label: "LeetCode", href: profile.leetcode, Icon: LeetcodeIcon },
];

const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-bg" />,
});

export default function Hero() {
  const [first, last] = profile.name.split(" ");
  const taps = useRef(0);
  return (
    <section id="top" className="relative h-[100svh] min-h-[620px] overflow-hidden">
      <div className="grid-bg absolute inset-0 opacity-60" />
      {/* the scene is draggable: full 360° rotation */}
      <div className="absolute inset-0 touch-pan-y" data-hover>
        <HeroScene />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg via-transparent to-bg/30" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-bg/80 to-transparent max-md:hidden" />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-end px-6 pb-14 md:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="pointer-events-auto mb-6 flex items-center gap-4"
        >
          {/* avatar with a slowly rotating accent ring */}
          <a href="#about" data-hover aria-label="About me" className="group relative block h-16 w-16 shrink-0 md:h-20 md:w-20">
            <span className="absolute -inset-[3px] animate-[spin_6s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,var(--accent),var(--accent2),transparent_70%,var(--accent))]" />
            <span className="absolute inset-0 overflow-hidden rounded-full border-2 border-bg">
              <Image
                src="/me.jpg"
                alt={`Portrait of ${profile.name}`}
                fill
                priority
                sizes="80px"
                className="object-cover object-[50%_22%] transition duration-500 group-hover:scale-110"
              />
            </span>
            <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-bg bg-[#28c840]" />
          </a>
          <div>
            <p className="font-mono text-sm text-muted">
              <motion.button
                type="button"
                aria-label="Wave back"
                whileTap={{ scale: 1.7, rotate: 24 }}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  sparks(r.left + r.width / 2, r.top + r.height / 2, 12, 46);
                  find("wave");
                }}
                className="-m-2 inline-block p-2"
              >
                <span className="inline-block origin-[70%_70%] animate-[wave_2.4s_ease-in-out_infinite]">👋</span>
              </motion.button> hi, i&apos;m
            </p>
            <span className="mt-1 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 font-mono text-xs text-accent">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              open to opportunities
            </span>
          </div>
        </motion.div>

        <h1
          onClick={() => {
            if (++taps.current % 5) return;
            waveName();
            find("name");
          }}
          className="pointer-events-auto w-fit overflow-hidden text-6xl font-semibold leading-[1.02] tracking-tight md:text-9xl">
          <HoverLetters text={first} />
          <br />
          <HoverLetters text={last} gradient />
        </h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="caret mt-5 max-w-xl text-lg text-muted"
        >
          {profile.role}. {profile.tagline}
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3 font-mono text-sm"
        >
          <span className="mb-2 block w-full"><WorldButton /></span>
          <Magnetic>
            <a href="#projects" className="glass block rounded-full px-6 py-3 transition hover:border-accent/60">
              View projects →
            </a>
          </Magnetic>
          <Magnetic>
            <a href="#contact" className="glass block rounded-full px-6 py-3 transition hover:border-accent/60">
              Contact me
            </a>
          </Magnetic>
          <span className="flex items-center gap-2 md:ml-2">
            {SOCIALS.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                title={label}
                data-hover
                className="glass flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:-translate-y-0.5 hover:border-accent/60 hover:text-accent"
              >
                <Icon className="h-5 w-5" />
              </a>
            ))}
          </span>
          <span className="ml-2 hidden items-center gap-2 text-xs text-muted md:flex">
            <span className="inline-block animate-bounce">↻</span> drag the laptop to rotate
          </span>
        </motion.div>
      </div>
    </section>
  );
}
