"use client";
import type { ColourEntry } from "@/lib/engines/concept-schema";

export function ColourPalette({ colours }: { colours: ColourEntry[] }) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        {colours.map((c) => (
          <div key={c.hex} className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 rounded-xl shadow-sm border border-white/20"
              style={{ backgroundColor: c.hex }}
              title={c.hex}
            />
            <span className="text-xs text-slate-500 font-mono">{c.hex}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        {colours.map((c) => (
          <div key={c.hex} className="flex items-start gap-3 text-sm">
            <div
              className="mt-0.5 w-4 h-4 rounded-full shrink-0 border border-slate-200"
              style={{ backgroundColor: c.hex }}
            />
            <div>
              <span className="font-medium text-slate-800">{c.name}</span>
              <span className="ml-2 text-xs text-slate-400 uppercase tracking-wide">{c.role}</span>
              <p className="text-slate-500 text-xs mt-0.5">{c.usage}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
