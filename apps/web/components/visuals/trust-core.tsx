"use client";

import { motion } from "framer-motion";
import { GitCompare, ScanSearch, ShieldCheck, Sparkles } from "lucide-react";
import { useState, type PointerEvent as ReactPointerEvent } from "react";

const ORBIT_LABELS = [
  { label: "Discover", icon: ScanSearch, className: "left-[4%] top-[22%]" },
  { label: "Validate", icon: ShieldCheck, className: "right-[2%] top-[38%]" },
  { label: "Remediate", icon: Sparkles, className: "left-[18%] bottom-[7%]" },
  { label: "Compare", icon: GitCompare, className: "right-[10%] bottom-[14%]" },
];

export function TrustCore() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [pressed, setPressed] = useState(false);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: y * -12, y: x * 16 });
  };

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[560px] select-none [perspective:1100px]"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
    >
      <div className="absolute inset-0 rounded-full bg-coral/10 blur-3xl" />

      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{
          rotateX: tilt.x,
          rotateY: tilt.y,
          scale: pressed ? 0.97 : 1,
        }}
        transition={{ type: "spring", stiffness: 140, damping: 18, mass: 0.7 }}
      >
        <div className="absolute inset-[17%] rounded-full border border-peach/35 bg-[radial-gradient(circle_at_35%_28%,rgba(255,190,155,0.36),rgba(255,105,65,0.10)_45%,rgba(18,12,10,0.88)_76%)] shadow-[0_0_90px_rgba(255,122,89,0.28)] [transform:translateZ(42px)]" />

        <div
          className="absolute inset-[8%] rounded-full border border-dashed border-peach/20"
          style={{ transform: "rotateX(68deg)" }}
        >
          <motion.div
            className="h-full w-full rounded-full border-t-2 border-coral/60"
            animate={{ rotateZ: 360 }}
            transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <div
          className="absolute inset-[4%] rounded-full border border-peach/15"
          style={{ transform: "rotateY(68deg)" }}
        >
          <motion.div
            className="h-full w-full rounded-full border-l-2 border-peach/50"
            animate={{ rotateZ: -360 }}
            transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <div
          className="absolute inset-[12%] rounded-full border border-peach/10"
          style={{ transform: "rotateX(-58deg) rotateY(44deg)" }}
        >
          <motion.div
            className="h-full w-full rounded-full border-b-2 border-coral/45"
            animate={{ rotateZ: 360 }}
            transition={{ duration: 38, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <motion.div
          className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[2rem] border border-peach/40 bg-[linear-gradient(145deg,rgba(255,138,92,0.28),rgba(30,18,14,0.95))] shadow-[0_0_60px_rgba(255,122,89,0.35)] [transform:translateZ(90px)]"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <ShieldCheck className="h-12 w-12 text-peach-strong" />
        </motion.div>

        {ORBIT_LABELS.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              className={`absolute ${item.className} flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs font-medium text-text-primary shadow-glow backdrop-blur-xl`}
              animate={{ y: [0, index % 2 === 0 ? -5 : 5, 0] }}
              transition={{
                duration: 4.5 + index * 0.7,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <Icon className="h-3.5 w-3.5 text-peach-strong" />
              {item.label}
            </motion.div>
          );
        })}
      </motion.div>

      <div className="absolute bottom-0 left-1/2 h-10 w-2/3 -translate-x-1/2 rounded-[100%] bg-coral/20 blur-2xl" />
    </div>
  );
}
