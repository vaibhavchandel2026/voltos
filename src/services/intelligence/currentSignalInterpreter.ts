import { CURRENT_BEHAVIOR_RULES } from "./currentBehaviorRules";

export type CurrentInput = {
  value?: number | null;
  behavior?: string | null;
};

/**
 * DC power supply current thresholds (Amps) for iPhone motherboard diagnosis.
 *
 * These values come from real-world repair bench measurements across iPhone 6–16 series:
 * - DEAD_CEILING (0.02A): Below this, the board draws almost nothing — typically a dead short
 *   on a main rail or open circuit before the PMIC even attempts boot.
 * - PULSE_CEILING (0.09A): Low pulsing in this range means the PMIC is trying to sequence
 *   but failing repeatedly — usually an S4/always-domain rail issue.
 * - BOOT_LOOP_CEILING (0.22A): The device gets past early boot but drops — secondary rails
 *   or SoC-level faults (NAND, baseband, display subsystem).
 * - Above 0.22A with no image: board reaches late boot but a subsystem hangs — check
 *   peripherals, display path, or late-stage power rails.
 */
const THRESHOLD = {
  /** Max current for "flat zero / dead short" pattern (Amps) */
  DEAD_CEILING: 0.02,
  /** Max current for "pulse repeat / PMIC retry" pattern (Amps) */
  PULSE_CEILING: 0.09,
  /** Max current for "boot then drop loop" pattern (Amps) */
  BOOT_LOOP_CEILING: 0.22,
} as const;

function findRule(pattern: string) {
  return CURRENT_BEHAVIOR_RULES.find((r) => r.pattern === pattern) || null;
}

function isValidCurrent(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 10;
}

export function interpretCurrentSignal(input: CurrentInput) {
  if (!input || typeof input !== "object") return null;

  const value = input.value ?? null;
  const behavior = typeof input.behavior === "string" ? input.behavior.toLowerCase().trim() : null;

  // Priority 1: explicit behavior description overrides numeric value
  if (behavior) {
    const direct = findRule(behavior);
    if (direct) return direct;
  }

  // Priority 2: numeric current reading
  if (value === null || value === undefined) return null;
  if (!isValidCurrent(value)) return null;

  if (value === 0) {
    return findRule("flat_zero");
  }

  if (value > 0 && value <= THRESHOLD.DEAD_CEILING) {
    return findRule("low_hold");
  }

  if (value > THRESHOLD.DEAD_CEILING && value <= THRESHOLD.PULSE_CEILING) {
    return findRule("pulse_repeat");
  }

  if (value > THRESHOLD.PULSE_CEILING && value <= THRESHOLD.BOOT_LOOP_CEILING) {
    return findRule("boot_then_drop_loop");
  }

  if (value > THRESHOLD.BOOT_LOOP_CEILING) {
    return findRule("high_hold_no_image");
  }

  return null;
}
