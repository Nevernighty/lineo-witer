// Pure helpers for the main-menu "recent" ribbon: no duplicates, no legacy
// placeholder names ("Користувацька"/"Custom") shown as if they were real names.
const LEGACY_NAMES = new Set(["користувацька", "custom", "власний", "власна", "custom rotor"]);

export const isLegacyName = (name?: string | null) => !name || LEGACY_NAMES.has(name.trim().toLowerCase());

const ROTOR_LABEL: Record<string, { ua: string; en: string }> = {
  hawt: { ua: "Горизонтальний", en: "Horizontal" },
  "vawt-h": { ua: "H-Дар'є", en: "H-Darrieus" },
  "vawt-tropo": { ua: "Дар'є", en: "Darrieus" },
  "vawt-helical": { ua: "Горлов", en: "Gorlov" },
  "vawt-savonius": { ua: "Савоніус", en: "Savonius" },
  "vawt-archimedes": { ua: "Архімед", en: "Archimedes" },
};

export function presetDisplayName(p: { name?: string; rotor_type?: string; geometry?: any }, lang: "ua" | "en") {
  if (!isLegacyName(p.name)) return p.name!.trim();
  const rotor = ROTOR_LABEL[p.rotor_type ?? ""]?.[lang] ?? (lang === "ua" ? "Ротор" : "Rotor");
  const n = p.geometry?.nBlades;
  const r = p.geometry?.tipRadius;
  return [rotor, n ? `${n} ${lang === "ua" ? "лоп." : "bl."}` : null, r ? `R ${Number(r).toFixed(1)} м` : null].filter(Boolean).join(" · ");
}

export function dedupeRecent<P extends { id: string; name?: string }, H extends { id: string; label?: string | null }>(
  presets: P[], history: H[], lang: "ua" | "en", maxPresets = 3, maxHistory = 2,
) {
  const seen = new Set<string>();
  const outP: P[] = [];
  for (const p of presets) {
    const key = presetDisplayName(p as any, lang).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    outP.push(p);
    if (outP.length >= maxPresets) break;
  }
  const outH: H[] = [];
  for (const h of history) {
    if (isLegacyName(h.label)) continue;
    const key = h.label!.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    outH.push(h);
    if (outH.length >= maxHistory) break;
  }
  return { presets: outP, history: outH };
}
