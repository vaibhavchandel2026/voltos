export type CurrentBehaviorRule = {
  id: string;
  pattern: string;
  description: string;
  likelyStages: string[];
  likelyFaultTypes: string[];
  commonCauses: string[];
  nextChecks: string[];
};

export const CURRENT_BEHAVIOR_RULES: CurrentBehaviorRule[] = [
  {
    id: "CPV2-001",
    pattern: "flat_zero",
    description: "No current draw at all",
    likelyStages: ["MAIN"],
    likelyFaultTypes: ["open_input", "main_missing", "dead_input_path"],
    commonCauses: [
      "PP_VDD_MAIN missing",
      "battery/input path open",
      "power path not reaching board"
    ],
    nextChecks: [
      "measure PP_VDD_MAIN",
      "check battery/input connector path",
      "measure main rail resistance"
    ]
  },
  {
    id: "CPV2-002",
    pattern: "instant_jump_then_zero",
    description: "Current jumps immediately then collapses",
    likelyStages: ["MAIN", "ALWAYS"],
    likelyFaultTypes: ["hard_short", "pmic_protection", "main_rail_collapse"],
    commonCauses: [
      "hard short on main rail",
      "PMIC protection trigger",
      "collapsing upstream rail"
    ],
    nextChecks: [
      "check for hard short",
      "inject safe voltage",
      "inspect thermal hotspot"
    ]
  },
  {
    id: "CPV2-003",
    pattern: "low_hold",
    description: "Low stable current with no full boot progression",
    likelyStages: ["ALWAYS", "S4"],
    likelyFaultTypes: ["always_domain_stall", "clock_missing", "reset_issue"],
    commonCauses: [
      "PP1V8_ALWAYS missing",
      "PMU clock missing",
      "reset / key handoff failure"
    ],
    nextChecks: [
      "check PP1V8_ALWAYS",
      "check PMU_CLK32K",
      "check reset/alive lines"
    ]
  },
  {
    id: "CPV2-004",
    pattern: "pulse_repeat",
    description: "Repeated current pulsing",
    likelyStages: ["S4", "S2", "S1"],
    likelyFaultTypes: ["boot_retry", "partial_short", "rail_instability"],
    commonCauses: [
      "S4/S2 rail collapse",
      "partial short on switched rail",
      "SoC attempting boot repeatedly"
    ],
    nextChecks: [
      "check switched rails in order",
      "measure voltage drop during pulse",
      "inspect warm area"
    ]
  },
  {
    id: "CPV2-005",
    pattern: "boot_then_drop_loop",
    description: "Board begins boot then falls and repeats",
    likelyStages: ["NAND", "S1", "late_boot"],
    likelyFaultTypes: ["boot_loop", "storage_failure", "late_stage_collapse"],
    commonCauses: [
      "NAND rail missing",
      "storage communication failure",
      "late compute or memory instability"
    ],
    nextChecks: [
      "check PP2V63_NAND",
      "check PP0V9_NAND",
      "check PP1V2_IO_NAND"
    ]
  },
  {
    id: "CPV2-006",
    pattern: "high_hold_no_image",
    description: "Board seems alive with higher hold current but no visible output",
    likelyStages: ["DISPLAY", "late_boot"],
    likelyFaultTypes: ["display_failure", "connector_issue", "visible_output_failure"],
    commonCauses: [
      "PP3V0_DISPLAY missing",
      "PP1V0_DISPLAY_VDD missing",
      "display connector issue"
    ],
    nextChecks: [
      "check display rail family",
      "inspect connector",
      "test known-good display"
    ]
  },
  {
    id: "CPV2-007",
    pattern: "slow_creep",
    description: "Current slowly rises abnormally",
    likelyStages: ["ALWAYS", "secondary"],
    likelyFaultTypes: ["leakage", "weak_short", "idle_drain"],
    commonCauses: [
      "leaky always-on section",
      "weak short on peripheral rail",
      "abnormal standby drain"
    ],
    nextChecks: [
      "thermal compare at idle",
      "check always-on rails",
      "inspect leakage-prone sections"
    ]
  },
  {
    id: "CPV2-008",
    pattern: "press_only_short",
    description: "Short or collapse appears only when trigger/power is pressed",
    likelyStages: ["S4", "S2", "triggered_rail"],
    likelyFaultTypes: ["triggered_short", "switching_collapse", "pmic_output_failure"],
    commonCauses: [
      "short on switched rail only after trigger",
      "PMIC output collapse under load",
      "downstream triggered section short"
    ],
    nextChecks: [
      "measure rail while pressing trigger",
      "identify first collapsing switched rail",
      "inspect triggered section thermally"
    ]
  }
];