import Image from "next/image";

/*
 * This is a plain link on purpose. A full page load frees this page's 3D scene
 * before the world starts, and lets the browser grow the button into the world
 * (see "view-transition" in globals.css).
 */

/** The main button in the hero: a window onto the world. */
export function WorldButton() {
  return (
    <a href="/world" className="portal-btn group">
      <Image src="/world/moon.jpg" alt="" fill sizes="560px" priority className="object-cover object-[60%_50%] transition-transform duration-700 group-hover:scale-110" />
      <span className="relative flex flex-col gap-0.5">
        <span className="font-sans text-xl font-bold tracking-tight md:text-2xl">Enter the 3D world</span>
        <span className="font-sans text-[0.95rem] font-medium">Run, jump and play my projects</span>
      </span>
      <svg aria-hidden viewBox="0 0 24 24" className="relative h-7 w-7 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12h16M13 5l7 7-7 7" />
      </svg>
    </a>
  );
}
