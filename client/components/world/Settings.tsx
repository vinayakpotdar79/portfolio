"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import * as sfx from "@/lib/sfx";
import { cameraName, CAMERAS, resetProgress, setSaved, SKIES, useSaved, type CameraName, type SkyName, type VolumeName, VOLUMES } from "./state";

const soundSub = (f: () => void) => {
  window.addEventListener("soundchange", f);
  return () => window.removeEventListener("soundchange", f);
};
export function Sound({ className = "hud-link" }: { className?: string }) {
  const on = useSyncExternalStore(soundSub, sfx.sfxEnabled, () => true);
  return (
    <button
      aria-pressed={on}
      onClick={() => {
        sfx.setSfxEnabled(!on);
        window.dispatchEvent(new Event("soundchange"));
      }}
      className={className}
    >
      Sound {on ? "on" : "off"}
    </button>
  );
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: T[]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} aria-pressed={o === value} onClick={() => onPick(o)} className="chip capitalize">{o}</button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Settings({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { volume, zoom, sky, done, boats } = useSaved();
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-label="Settings" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className="settings">
      <div className="space-y-6 p-6">
        <Choice<CameraName> label="Camera" value={cameraName(zoom)} options={Object.keys(CAMERAS) as CameraName[]} onPick={(c) => setSaved({ zoom: CAMERAS[c] })} />
        <Choice<SkyName> label="Sky" value={sky} options={Object.keys(SKIES) as SkyName[]} onPick={(s) => setSaved({ sky: s })} />
        <Choice<VolumeName> label="Volume" value={volume} options={Object.keys(VOLUMES) as VolumeName[]} onPick={(v) => setSaved({ volume: v })} />
        <div className="flex flex-wrap gap-2">
          <Sound className="chip" />
          <button className="chip" onClick={() => { setSaved({ guided: false }); onClose(); }}>Show the controls again</button>
          {(done.length > 0 || boats.length > 0) && <button className="chip" onClick={resetProgress}>Start over</button>}
        </div>
        <button className="ink-link font-semibold" onClick={onClose}>Close</button>
      </div>
    </dialog>
  );
}
