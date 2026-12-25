"use client";

import { cn } from "@/lib/utils";

/**
 * Ambient pastel / dark-slate gradient canvas with softly floating
 * luminous orbs behind frosted Glass-Neumorphism containers.
 * Respects prefers-reduced-motion and hides on print.
 */
export function GlassAmbientBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "glass-ambient-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden no-print",
        className
      )}
    >
      {/* Top-left primary floating orb */}
      <div className="glass-orb glass-orb-1" />
      {/* Top-right secondary floating orb */}
      <div className="glass-orb glass-orb-2" />
      {/* Bottom-left accent floating orb */}
      <div className="glass-orb glass-orb-3" />
      {/* Center-right subtle depth orb */}
      <div className="glass-orb glass-orb-4" />
      {/* Very soft diagonal specular veil for cohesive glass refraction */}
      <div className="glass-ambient-veil" />
    </div>
  );
}
