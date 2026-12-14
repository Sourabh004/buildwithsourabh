import type { CSSProperties } from "react";

interface VelocityMarqueeProps {
  text: string;
  /** % of the strip per second; negative runs the other way */
  baseVelocity?: number;
  outline?: boolean;
  className?: string;
}

/**
 * Plain CSS marquee. It runs on the compositor, so it never competes with
 * scrolling or the 3D scenes (the old version recalculated on every frame).
 */
const VelocityMarquee = ({ text, baseVelocity = 2, outline = false, className = "" }: VelocityMarqueeProps) => {
  const style: CSSProperties = {
    animation: `marquee-quarter ${25 / Math.max(Math.abs(baseVelocity), 0.1)}s linear infinite ${baseVelocity < 0 ? "reverse" : "normal"}`,
  };

  return (
    <div className={`relative z-10 overflow-hidden whitespace-nowrap border-y-2 border-foreground bg-background py-4 md:py-6 ${className}`}>
      <div style={style} className="marquee-track flex w-max whitespace-nowrap">
        {Array.from({ length: 4 }, (_, i) => (
          <span
            key={i}
            aria-hidden={i > 0}
            className={`mr-8 font-display text-4xl uppercase leading-none md:text-6xl ${
              outline ? "text-outline" : "text-foreground"
            }`}
          >
            {text}&nbsp;
          </span>
        ))}
      </div>
    </div>
  );
};

export default VelocityMarquee;
