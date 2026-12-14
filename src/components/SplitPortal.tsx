import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { DeskScene, SceneSlot } from "./three/SceneSlot";
import { alsoVisited, stops } from "@/data/events";

type SideId = "tech" | "gaming";

type Stat = { label: string; value: string };

type Side = {
  id: SideId;
  num: string;
  title: string;
  to: string;
  stats: Stat[];
  bg: string;
  ink: string;
};

/** One accent for both sides, so the pair reads as one design (cream / ink + orange) */
const ACCENT = "#F77F1A";

// Every figure here comes from the site's own data: the AI Stack list, the event stops, the About stats
const cities = new Set([...stops.map((s) => s.city), ...alsoVisited.map((s) => s.city)]).size;

const sides: Side[] = [
  {
    id: "tech",
    num: "01",
    title: "TECH",
    to: "/tech",
    stats: [
      { label: "Tools", value: "12" },
      { label: "Main", value: "n8n" },
      { label: "AI", value: "Claude · GPT" },
    ],
    bg: "hsl(var(--background))",
    ink: "hsl(var(--foreground))",
  },
  {
    id: "gaming",
    num: "02",
    title: "GAMING",
    to: "/gaming",
    stats: [
      { label: "Events", value: String(stops.length) },
      { label: "Cities", value: String(cities) },
      { label: "Years", value: "6+" },
    ],
    bg: "hsl(var(--foreground))",
    ink: "hsl(var(--background))",
  },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/** Quiet stats row: a hairline, three small figures and an "enter" link. Orange only shows on hover. */
const StatStrip = ({ side, active }: { side: Side; active: boolean }) => (
  <div className="w-full max-w-[26rem] text-left">
    <span className="block h-px w-full bg-current opacity-20" />
    <div className="mt-3 flex items-end justify-between gap-6">
      <div className="flex gap-6">
        {side.stats.map((s) => (
          <div key={s.label} className="whitespace-nowrap">
            <span className="block font-grotesk text-[9px] font-bold uppercase tracking-[0.2em] opacity-55">{s.label}</span>
            <span className="mt-1 block font-grotesk text-base font-bold leading-none">{s.value}</span>
          </div>
        ))}
      </div>
      <span
        className="flex items-center gap-1.5 whitespace-nowrap font-grotesk text-[10px] font-bold uppercase tracking-[0.2em] transition-colors duration-300"
        style={{ color: active ? ACCENT : undefined }}
      >
        Enter
        <motion.span animate={{ rotate: active ? 45 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
          <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} />
        </motion.span>
      </span>
    </div>
  </div>
);

const ROWS = 4;
const HERO_ROW = 1;

/**
 * The title stacked four times on the outer side of the panel, kept clear of the character
 * on the seam: outlined echoes around one solid row. Sized to the free width (container
 * units) so "GAMING" never runs under the desk. On hover the rows line up and the solid row
 * turns orange.
 */
const WordStack = ({ side, active, dimmed }: { side: Side; active: boolean; dimmed: boolean }) => {
  const tech = side.id === "tech";
  return (
    <div aria-hidden className="pointer-events-none w-full select-none" style={{ containerType: "inline-size" }}>
      <div
        className={`flex flex-col font-display uppercase leading-[0.86] tracking-tight ${tech ? "items-start" : "items-start md:items-end"}`}
        style={{ fontSize: "min(17cqw, 9.5rem)" }}
      >
        {Array.from({ length: ROWS }).map((_, i) => {
          const hero = i === HERO_ROW;
          // idle rows step in a little; hovering lines them up
          const rest = (i % 2 ? 0.22 : 0) * (tech ? 1 : -1);
          return (
            <motion.span
              key={i}
              className="block whitespace-nowrap"
              animate={{
                x: `${active ? 0 : rest}em`,
                opacity: hero ? 1 : active ? 0.55 : dimmed ? 0.2 : 0.35,
                color: hero ? (active ? ACCENT : side.ink) : "rgba(0,0,0,0)",
              }}
              transition={{ duration: 0.55, delay: active ? i * 0.05 : 0, ease: EASE }}
              style={{ WebkitTextStroke: hero ? undefined : `1.5px ${side.ink}` }}
            >
              {side.title}
            </motion.span>
          );
        })}
      </div>
    </div>
  );
};

const Panel = ({
  side,
  hovered,
  setHovered,
  index,
  inView,
}: {
  side: Side;
  hovered: SideId | null;
  setHovered: (id: SideId | null) => void;
  index: number;
  inView: boolean;
}) => {
  const active = hovered === side.id;
  const dimmed = hovered !== null && !active;
  const tech = side.id === "tech";

  return (
    <motion.div
      initial={{ x: index === 0 ? "-100%" : "100%" }}
      animate={inView ? { x: "0%" } : {}}
      transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
      style={{ background: side.bg, flexBasis: 0, color: side.ink }}
      className="relative min-h-[60vh] flex-1 overflow-hidden border-foreground max-md:border-b-2 md:min-h-0 md:border-r-2 md:last:border-r-0"
    >
      <div className="h-full w-full" onMouseEnter={() => setHovered(side.id)} onMouseLeave={() => setHovered(null)}>
        <Link to={side.to} className="cursor-hover block h-full w-full" aria-label={`Enter ${side.title.toLowerCase()}`}>
          {/* Focus: the side you're not on goes out of focus */}
          <motion.div
            className="relative h-full w-full"
            animate={{ filter: dimmed ? "blur(6px)" : "blur(0px)", opacity: dimmed ? 0.55 : 1 }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            {/* Word stack in the middle, stats at the bottom; both kept clear of the seam */}
            <div
              className={`relative flex h-full flex-col justify-between gap-8 px-6 pb-8 pt-10 md:px-10 md:pb-10 md:pt-14 ${
                tech ? "md:items-start md:pr-[250px]" : "md:items-end md:pl-[250px] md:text-right"
              }`}
            >
              <div className="flex w-full flex-1 items-center">
                <WordStack side={side} active={active} dimmed={dimmed} />
              </div>

              <StatStrip side={side} active={active} />
            </div>
          </motion.div>
        </Link>
      </div>
    </motion.div>
  );
};

/* ───────────────────────── Desk corner ───────────────────────── */

const ACTIVITY: Record<SideId, string[]> = {
  tech: ["wiring an n8n flow", "writing SQL", "shipping an AI agent"],
  gaming: ["clutching a 1v3", "ranked grind", "watching the VOD back"],
};

/**
 * Sits on the seam: a character on a swivel chair between a coding desk and a gaming rig.
 * Hovering a side turns him to that desk; left alone, he switches on his own every few seconds.
 */
const DeskCorner = ({ mode, hovered, inView }: { mode: SideId; hovered: SideId | null; inView: boolean }) => {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setStep((n) => n + 1), 2100);
    return () => window.clearInterval(id);
  }, [reduce]);
  const list = ACTIVITY[mode];
  const label = list[step % list.length];
  const gaming = mode === "gaming";

  return (
    <motion.div
      initial={{ opacity: 0, y: 80 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.9, ease: EASE }}
      style={{ left: "50%", x: "-50%" }}
      className="pointer-events-none absolute bottom-0 z-20 hidden h-[500px] w-[480px] md:block"
    >
      {/* room light: warm lamp glow for tech, RGB wash for gaming */}
      <motion.div
        aria-hidden
        className="absolute inset-x-6 bottom-6 top-20 rounded-full blur-3xl"
        animate={{ opacity: gaming ? 0 : 0.45 }}
        transition={{ duration: 1.1, ease: EASE }}
        style={{ background: "radial-gradient(circle at 35% 55%, #FFC46B, transparent 65%)" }}
      />
      <motion.div
        aria-hidden
        className="absolute inset-x-4 bottom-4 top-16 overflow-hidden rounded-full blur-2xl"
        animate={{ opacity: gaming ? 0.7 : 0 }}
        transition={{ duration: 1.1, ease: EASE }}
      >
        <div
          className="absolute -inset-1/2"
          style={{ background: "conic-gradient(#FF3D8B, #9B5DE5, #3DC7FF, #C6F24E, #FFB13D, #FF3D8B)" }}
        />
      </motion.div>

      <SceneSlot className="absolute inset-0">{(on) => <DeskScene active={on} mode={mode} />}</SceneSlot>

      {/* what he's doing right now */}
      <div className="absolute inset-x-0 top-2 flex justify-center">
        <AnimatePresence mode="wait">
          <motion.span
            key={`${mode}-${label}`}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -8, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#1F271B] px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-widest shadow-[3px_3px_0_#1F271B]"
            style={{ background: ACCENT, color: "#1F271B" }}
          >
            <span className="relative flex h-2 w-2">
              <span className="relative h-2 w-2 rounded-full bg-[#1F271B]" />
            </span>
            {label}
          </motion.span>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

const SplitPortal = () => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-120px" });
  const [hovered, setHovered] = useState<SideId | null>(null);
  const reduce = useReducedMotion();
  // Nobody hovering: the character switches desks on his own so both sides get seen (touch included)
  const [auto, setAuto] = useState<SideId>("tech");
  useEffect(() => {
    if (hovered || !inView || reduce) return;
    const id = window.setInterval(() => setAuto((a) => (a === "tech" ? "gaming" : "tech")), 5200);
    return () => window.clearInterval(id);
  }, [hovered, inView, reduce]);
  const deskMode = hovered ?? auto;

  return (
    <section id="sides" ref={ref} className="relative overflow-hidden border-b-2 border-foreground">
      {/* Panels — equal halves; hover only focuses (no resizing, which forced a relayout every frame) */}
      <div className="relative flex flex-col md:h-[88vh] md:flex-row">
        {sides.map((side, i) => (
          <div key={side.id} className="flex md:min-w-0 md:flex-1">
            <Panel side={side} hovered={hovered} setHovered={setHovered} index={i} inView={inView} />
          </div>
        ))}

        {/* Character on the seam — swivels to whichever desk you hover */}
        <DeskCorner mode={deskMode} hovered={hovered} inView={inView} />
      </div>

      {/* How this section was made */}
      <div className="relative border-t-2 border-foreground bg-background px-6 py-6 md:px-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 md:flex-row md:items-center md:gap-8">
          <span
            className="flex shrink-0 items-center gap-2 self-start rounded-full border-2 border-foreground px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-widest md:self-auto"
            style={{ background: ACCENT }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Built with Claude
          </span>
          <p className="text-sm leading-relaxed text-foreground/80 md:text-[15px]">
            I made this section with Claude Code: the desk, the person on the chair and the lighting are all code, shaped by
            prompting, checking it in the browser and changing it until it felt right. Most of my experiments start the same
            way now. I try the idea quickly with Claude and keep what works.
          </p>
        </div>
      </div>
    </section>
  );
};

export default SplitPortal;