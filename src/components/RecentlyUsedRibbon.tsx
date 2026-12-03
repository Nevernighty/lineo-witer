import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useCloudSync } from "@/hooks/useCloudSync";
import type { Lang } from "@/utils/i18n";
import { dedupeRecent, presetDisplayName } from "@/utils/recentItems";

export function RecentlyUsedRibbon({ lang }: { lang: Lang }) {
  const { user, listPresets, listHistory } = useCloudSync();
  const [presets, setPresets] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    listPresets(8).then((p) => setPresets(p ?? []));
    listHistory(12).then((h) => setHistory(h ?? []));
  }, [user, listPresets, listHistory]);

  const { presets: shownPresets, history: shownHistory } = dedupeRecent(presets, history, lang);
  if (!user || (shownPresets.length === 0 && shownHistory.length === 0)) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="w-full max-w-lg mb-3 flex flex-wrap gap-2 justify-center"
    >
      {shownPresets.map((p) => (
        <Link
          key={p.id}
          to="/blade-lab"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/30 text-[11px] text-primary hover:bg-primary/20 transition-colors"
          title={presetDisplayName(p, lang)}
        >
          <Sparkles className="w-3 h-3" />
          <span className="max-w-[140px] truncate">{presetDisplayName(p, lang)}</span>
        </Link>
      ))}
      {shownHistory.map((h) => (
        <div
          key={h.id}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card/60 border border-border/30 text-[11px] text-muted-foreground"
        >
          <Clock className="w-3 h-3" />
          <span className="max-w-[140px] truncate">{h.label}</span>
        </div>
      ))}
    </motion.div>
  );
}
