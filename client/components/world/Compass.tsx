"use client";

import { useEffect, useRef } from "react";
import { RING, STOPS, stopPos, useSaved, useView, world } from "./state";
import { PROJECTS } from "./play/rules";

const spots = STOPS.map((_, i) => stopPos(i));
const K = 40 / RING;

/** The ring from above. Opens the list of places. */
export default function Compass({ onOpen }: { onOpen: () => void }) {
  const { near } = useView();
  const { done, boats } = useSaved();
  const me = useRef<SVGGElement>(null);
  useEffect(() => {
    let raf = 0;
    const f = () => {
      me.current?.setAttribute("transform", `translate(${world.pos.x * K} ${world.pos.z * K}) rotate(${(-world.yaw * 180) / Math.PI})`);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);
  const played = PROJECTS.filter((p) => done.includes(p)).length;
  return (
    <button onClick={onOpen} className="compass group" aria-label={`Places. ${played} of 5 projects played, ${boats.length} of 5 paper boats found.`}>
      <svg viewBox="-62 -62 124 124" className="h-28 w-28 md:h-36 md:w-36">
        <circle r="58" fill="rgb(20 18 52 / 0.55)" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.2" />
        <circle r="40" fill="none" stroke="rgb(255 255 255 / 0.28)" strokeDasharray="2 4" />
        {spots.map((p, i) => {
          const ok = done.includes(STOPS[i].id);
          return (
            <g key={STOPS[i].id} transform={`translate(${p.x * K} ${p.z * K})`}>
              <circle r={near === i ? 8 : 5.5} fill={ok || near === i ? STOPS[i].tint : "#1b1a45"} stroke={STOPS[i].tint} strokeWidth="2" className="transition-all duration-300" />
              {ok && <path d="M-2.6 .2l1.8 1.9L2.9 -2" fill="none" stroke="#171a2b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="tick" />}
            </g>
          );
        })}
        <g ref={me}><path d="M0 -8 L5.5 6 L0 3 L-5.5 6Z" fill="#fff" /></g>
      </svg>
      <span className="text-sm font-semibold leading-tight">{played}/5 projects<br />{boats.length}/5 boats</span>
    </button>
  );
}
