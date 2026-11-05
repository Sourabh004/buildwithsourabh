import { useRef, useState } from "react";
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowUpRight, Cpu, Gamepad2 } from "lucide-react";
import { PortalScene, SceneSlot } from "./three/SceneSlot";

type SideId = "tech" | "gaming";

type Side = {
  id: SideId;
  num: string;
  title: string;
  to: string;
  desc: string;
  tags: string[];
  words: string[];
  icon: React.ElementType;
  /** idle panel background */
  bg: string;
  /** flood color that rises on hover */
  flood: string;
  /** text color when idle */
  ink: string;
  /** text color once the flood covers the panel */
  inkActive: string;
};

const sides: Side[] = [
  {
    id: "tech",
    num: "01",
    title: "TECH",
    to: "/tech",
    desc: "Data pipelines, AI agents and automations that do the boring work for me.",
    tags: ["AI AGENTS", "ANALYTICS", "AUTOMATION"],
    words: ["N8N", "SQL", "POWER BI", "BIGQUERY", "OPENAI", "AIRTABLE", "PYTHON", "LOOKER"],
    icon: Cpu,
    bg: "hsl(var(--background))",
    flood: "#F77F1A",
    ink: "hsl(var(--foreground))",
    inkActive: "hsl(var(--foreground))",
  },
  {
    id: "gaming",
    num: "02",
    title: "GAMING",
    to: "/gaming",
    desc: "Esports, community and the culture of play — analyzed like a dataset.",
    tags: ["ESPORTS", "COMMUNITY", "CULTURE"],
    words: ["ESPORTS", "PC GAMING", "VIEWERSHIP", "STREAMS", "DISCORD", "MOTORSPORT", "META", "RANKED"],
    icon: Gamepad2,
    bg: "hsl(var(--foreground))",
    flood: "#C6F24E",
    ink: "hsl(var(--background))",
    inkActive: "hsl(var(--foreground))",
  },
];

/**
 * 3D grid tunnel: a floor and a ceiling plane in perspective, both streaming toward the
 * viewer and meeting at a glowing horizon behind the title. Pure CSS — no extra WebGL.
 */
const GridTunnel = ({ color, active }: { color: string; active: boolean }) => {
  const plane = (kind: "floor" | "ceil"): React.CSSProperties => ({
    position: "absolute",
    left: "-60%",
    width: "220%",
    height: "140%",
    ...(kind === "floor" ? { top: "50%", transformOrigin: "50% 0%" } : { bottom: "50%", transformOrigin: "50% 100%" }),
    transform: `rotateX(${kind === "floor" ? 72 : -72}deg)`,
    overflow: "hidden",
    // fade into the horizon
    maskImage: `linear-gradient(${kind === "floor" ? "to bottom" : "to top"}, transparent 0%, black 45%)`,
    WebkitMaskImage: `linear-gradient(${kind === "floor" ? "to bottom" : "to top"}, transparent 0%, black 45%)`,
  });
  // The grid itself slides one cell per loop via transform (GPU-composited, no repaint)
  const lines = (kind: "floor" | "ceil"): React.CSSProperties => ({
    position: "absolute",
    inset: kind === "floor" ? "-30px 0 0 0" : "0 0 -30px 0",
    backgroundImage: `linear-gradient(${color} 1.5px, transparent 1.5px), linear-gradient(90deg, ${color} 1.5px, transparent 1.5px)`,
    backgroundSize: "30px 30px",
    animation: `${kind === "floor" ? "grid-run-down" : "grid-run-up"} 0.9s linear infinite`,
  });

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500"
      style={{ perspective: "420px", perspectiveOrigin: "50% 50%", opacity: active ? 0.55 : 0.3 }}
    >
      <div style={plane("floor")}>
        <div className="grid-plane" style={lines("floor")} />
      </div>
      <div style={plane("ceil")}>
        <div className="grid-plane" style={lines("ceil")} />
      </div>
      {/* horizon glow */}
      <div
        className="absolute inset-x-0 top-1/2 h-24 -translate-y-1/2 blur-2xl"
        style={{ background: `radial-gradient(ellipse at center, ${color}, transparent 70%)`, opacity: 0.35 }}
      />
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
  const Icon = side.icon;
  const textColor = active ? side.inkActive : side.ink;

  // Content block tilts toward the pointer while the panel is hovered
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const tiltSpring = { stiffness: 150, damping: 16 };
  const tiltX = useSpring(useTransform(py, [0, 1], [10, -10]), tiltSpring);
  const tiltY = useSpring(useTransform(px, [0, 1], [-14, 14]), tiltSpring);
  const onTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };

  return (
    <motion.div
      initial={{ x: index === 0 ? "-100%" : "100%" }}
      animate={inView ? { x: "0%" } : {}}
      transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      style={{ background: side.bg, flexBasis: 0 }}
      className="relative min-h-[55vh] flex-1 overflow-hidden border-foreground max-md:border-b-2 md:min-h-0 md:border-r-2 md:last:border-r-0"
    >
      <motion.div
        animate={{ flexGrow: 1 }}
        className="h-full w-full"
        onMouseEnter={() => setHovered(side.id)}
        onMouseLeave={() => {
          setHovered(null);
          px.set(0.5);
          py.set(0.5);
        }}
        onPointerMove={onTilt}
      >
        <Link to={side.to} className="cursor-hover block h-full w-full">
          {/* Color flood rising from the bottom */}
          <motion.div
            animate={{ scaleY: active ? 1 : 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ background: side.flood, originY: 1 }}
            className="absolute inset-0"
          />

          {/* 3D grid tunnel — neon volt on the dark gaming side until the flood covers it */}
          <GridTunnel color={side.id === "gaming" && !active ? "#C6F24E" : "#1F271B"} active={active} />

          {/* 3D ring of objects orbiting the title — speeds up on hover */}
          <SceneSlot className="pointer-events-none absolute inset-0">
            {(on) => <PortalScene active={on} hovered={active} dimmed={dimmed} kind={side.id} />}
          </SceneSlot>

          {/* Content */}
          <motion.div
            animate={{ scale: dimmed ? 0.92 : 1, opacity: dimmed ? 0.55 : 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex h-full flex-col items-center justify-center gap-5 px-12 py-16 text-center transition-colors duration-300 md:gap-7"
            style={{ color: textColor, rotateX: tiltX, rotateY: tiltY, transformPerspective: 900 }}
          >
            {/* Tag */}
            <span
              className="flex items-center gap-2 rounded-full border-2 px-4 py-1.5 font-grotesk text-[10px] font-bold uppercase tracking-widest"
              style={{ borderColor: textColor }}
            >
              <Icon className="h-3.5 w-3.5" />
              {side.num} / THE {side.title} SIDE
            </span>

            {/* Giant title — outline crossfades to solid on hover */}
            <span
              className="relative block font-display uppercase leading-none tracking-tight"
              style={{ fontSize: "clamp(3.25rem, 6.5vw, 8.5rem)" }}
            >
              <motion.span
                animate={{ opacity: active ? 0 : 1 }}
                transition={{ duration: 0.25 }}
                className="block"
                style={{ WebkitTextStroke: `2px ${textColor}`, color: "transparent" }}
                aria-hidden
              >
                {side.title}
              </motion.span>
              <motion.span
                animate={{ opacity: active ? 1 : 0, rotate: active ? -2 : 0, scale: active ? 1.04 : 1 }}
                transition={{ duration: 0.25 }}
                className="absolute inset-0 block"
              >
                {side.title}
              </motion.span>
            </span>

            <p className="max-w-xs text-sm font-medium leading-relaxed opacity-80 md:text-base">
              {side.desc}
            </p>

            {/* Tag pills */}
            <div className="flex flex-wrap justify-center gap-2">
              {side.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full border-2 px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-wider"
                  style={{ borderColor: textColor }}
                >
                  {t}
                </span>
              ))}
            </div>

            {/* Enter button */}
            <span className="mt-2 flex items-center gap-3">
              <motion.span
                animate={{ rotate: active ? 45 : 0, scale: active ? 1.15 : 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 18 }}
                className="flex h-12 w-12 items-center justify-center rounded-full border-2"
                style={{ borderColor: textColor, background: active ? textColor : "transparent" }}
              >
                <ArrowUpRight
                  className="h-5 w-5 transition-colors duration-200"
                  style={{ color: active ? side.flood : textColor }}
                />
              </motion.span>
              <span className="font-grotesk text-xs font-bold uppercase tracking-widest">
                Enter {side.title.toLowerCase()}
              </span>
            </span>
          </motion.div>
        </Link>
      </motion.div>
    </motion.div>
  );
};

/* ───────────────────────── VS coin ───────────────────────── */

const COIN = 112; // px
const EDGE = 14; // coin thickness in px

const CoinFace = ({ back }: { back?: boolean }) => {
  const tech = !back;
  const Icon = tech ? Cpu : Gamepad2;
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center rounded-full"
      style={{
        transform: `${back ? "rotateY(180deg) " : ""}translateZ(${EDGE / 2}px)`,
        backfaceVisibility: "hidden",
        background: tech
          ? "radial-gradient(circle at 35% 30%, #FFB46B 0%, #F77F1A 45%, #C85A06 100%)"
          : "radial-gradient(circle at 35% 30%, #EFFFA6 0%, #C6F24E 45%, #8DB521 100%)",
        border: "3px solid #1F271B",
      }}
    >
      {/* ridged rim */}
      <span
        className="absolute inset-[5px] rounded-full"
        style={{
          background: "repeating-conic-gradient(rgba(31,39,27,0.35) 0 4deg, transparent 4deg 9deg)",
          WebkitMask: "radial-gradient(circle, transparent 62%, black 63%)",
          mask: "radial-gradient(circle, transparent 62%, black 63%)",
        }}
      />
      {/* sheen */}
      <span className="absolute inset-0 rounded-full" style={{ background: "linear-gradient(130deg, rgba(255,255,255,0.45), transparent 45%)" }} />
      <Icon className="relative h-8 w-8" style={{ color: "#1F271B" }} strokeWidth={2.4} />
      <span className="relative mt-1 font-display text-[11px] uppercase leading-none tracking-wider" style={{ color: "#1F271B" }}>
        {tech ? "Tech" : "Gaming"}
      </span>
    </div>
  );
};

const VsCoin = ({ hovered, inView }: { hovered: SideId | null; inView: boolean }) => {
  const reduce = useReducedMotion();
  // Hovering one side nudges you to the other: show the opposite face
  const target = hovered === "tech" ? 180 : hovered === "gaming" ? 0 : null;
  const ringText =
    hovered === "tech" ? "ENTER GAMING ✦ ENTER GAMING ✦ " : hovered === "gaming" ? "ENTER TECH ✦ ENTER TECH ✦ " : "PICK YOUR SIDE ✦ PICK YOUR SIDE ✦ ";
  const ink = "#FAF0D7";

  return (
    <motion.div
      initial={{ scale: 0, rotate: -180 }}
      animate={inView ? { scale: 1, rotate: 0, left: hovered === "tech" ? "75%" : hovered === "gaming" ? "22%" : "50%" } : {}}
      transition={{ type: "spring", stiffness: 160, damping: 18 }}
      style={{ left: "50%" }}
      className="pointer-events-none absolute top-1/2 z-20 hidden -translate-x-1/2 -translate-y-1/2 md:block"
    >
      <div className="relative flex h-44 w-44 items-center justify-center">
        {/* energy pulses */}
        {!reduce &&
          [0, 1].map((k) => (
            <motion.span
              key={k}
              className="absolute rounded-full border-2"
              style={{ width: COIN, height: COIN, borderColor: hovered === "tech" ? "#C6F24E" : "#F77F1A" }}
              animate={{ scale: [1, 1.55], opacity: [0.7, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: k, ease: "easeOut" }}
            />
          ))}

        {/* orbiting ring text on a dark band */}
        <div className="absolute inset-0 rounded-full border-2 border-[#FAF0D7] bg-[#1F271B] shadow-[0_0_0_2px_#1F271B,5px_5px_0_2px_rgba(31,39,27,0.45)]" />
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full animate-spin-slow">
          <defs>
            <path id="vs-ring" d="M 50,50 m -42,0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0" />
          </defs>
          <text fill={ink} fontFamily="inherit" fontSize="7.6" fontWeight="bold" letterSpacing="0.2em">
            <textPath href="#vs-ring">{ringText}</textPath>
          </text>
        </svg>

        {/* the coin */}
        <div style={{ perspective: 700, width: COIN, height: COIN }} className="relative">
          <motion.div
            className="relative h-full w-full"
            style={{ transformStyle: "preserve-3d" }}
            animate={target === null ? (reduce ? { rotateY: 0 } : { rotateY: [0, 0, 180, 180, 360] }) : { rotateY: target }}
            transition={
              target === null
                ? { duration: 4.5, repeat: Infinity, ease: "easeInOut", times: [0, 0.3, 0.5, 0.8, 1] }
                : { type: "spring", stiffness: 120, damping: 14 }
            }
          >
            {/* thickness: stacked edge discs */}
            {Array.from({ length: EDGE }).map((_, i) => (
              <span
                key={i}
                className="absolute inset-0 rounded-full"
                style={{
                  transform: `translateZ(${i - EDGE / 2 + 0.5}px)`,
                  background: i % 3 === 0 ? "#3B3A1E" : "#1F271B",
                }}
              />
            ))}
            <CoinFace />
            <CoinFace back />
          </motion.div>
        </div>

        {/* VS tag pinned under the coin */}
        <motion.span
          className="absolute -bottom-1 rounded-md border-2 border-[#1F271B] bg-[#FAF0D7] px-2.5 py-0.5 font-display text-sm uppercase leading-none shadow-[3px_3px_0_#1F271B]"
          animate={reduce ? undefined : { rotate: [-4, 4, -4] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ color: "#F77F1A" }}
        >
          VS
        </motion.span>
      </div>
    </motion.div>
  );
};

const SplitPortal = () => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-120px" });
  const [hovered, setHovered] = useState<SideId | null>(null);

  return (
    <section id="sides" ref={ref} className="relative overflow-hidden border-b-2 border-foreground">
      {/* Panels — hovered side grows, the other gives way */}
      <div className="relative flex flex-col md:h-[88vh] md:flex-row">
        {sides.map((side, i) => (
          <motion.div
            key={side.id}
            animate={{
              flex: hovered === side.id ? 1.6 : hovered ? 0.75 : 1,
            }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex md:min-w-0"
          >
            <Panel side={side} hovered={hovered} setHovered={setHovered} index={i} inView={inView} />
          </motion.div>
        ))}

        {/* 3D coin on the seam — flips between the two sides, snaps to the other side on hover */}
        <VsCoin hovered={hovered} inView={inView} />
      </div>
    </section>
  );
};

export default SplitPortal;