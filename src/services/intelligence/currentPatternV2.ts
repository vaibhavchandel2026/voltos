import { buildCurrentConfidenceEvidence } from "./currentConfidence";

type CurrentPatternResult = {
  found: boolean;
  pattern: string | null;
  likelyStages: string[];
  likelyFaultTypes: string[];
  confidence: number;
  confidenceEvidence: string[];
};

function normalizeCurrent(value?: number | null): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return null;
}

export async function runCurrentPatternV2(input: {
  current?: number | null;
  currentBehavior?: string;
}): Promise<CurrentPatternResult> {
  const current = normalizeCurrent(input.current);

  if (current === null) {
    return {
      found: false,
      pattern: null,
      likelyStages: [],
      likelyFaultTypes: [],
      confidence: 0,
      confidenceEvidence: ["no valid current reading"],
    };
  }

  let classification = "unknown";
  let stageHint = "UNKNOWN";
  let likelyFaultTypes: string[] = [];
  let confidence = 55;
  let checks: string[] = [];

  if (current === 0) {
    classification = "no_start_or_main_missing";
    stageHint = "MAIN";
    likelyFaultTypes = ["main_input_missing", "dead_board"];
    confidence = 72;
    checks = ["PP_VDD_MAIN voltage", "PP_VDD_MAIN resistance", "main input path continuity"];
  } else if (current >= 0.005 && current <= 0.02) {
    classification = "always_domain_stall";
    stageHint = "ALWAYS";
    likelyFaultTypes = ["always_rail_failure", "clock_missing", "reset_failure"];
    confidence = 79;
    checks = ["PP1V8_ALWAYS", "PMU_CLK32K", "PMU_TO_SYSTEM_COLD_RESET_L"];
  } else if (current > 0.02 && current <= 0.05) {
    classification = "s4_stage_stall";
    stageHint = "S4";
    likelyFaultTypes = ["s4_rail_failure", "early_stage_stall"];
    confidence = 84;
    checks = ["PP1V8_S4", "PP1V2_S4", "PP1V0_S4"];
  } else if (current > 0.05 && current <= 0.09) {
    classification = "s2_stage_stall";
    stageHint = "S2";
    likelyFaultTypes = ["s2_rail_failure", "secondary_rail_issue"];
    confidence = 86;
    checks = ["PP1V8_S2", "PP1V1_S2", "PP1V2_S2", "PP0V7_VDD_LOW_S2"];
  } else if (current > 0.09 && current <= 0.15) {
    classification = "s1_compute_issue";
    stageHint = "S1";
    likelyFaultTypes = ["soc_failure", "cpu_rail_issue", "gpu_overload"];
    confidence = 88;
    checks = ["PP_SOC_S1", "PP_CPU_ECORE", "PP_CPU_PCORE", "PP_GPU"];
  } else {
    classification = "late_stage_or_abnormal";
    stageHint = "LATE";
    likelyFaultTypes = ["late_boot_failure"];
    confidence = 60;
    checks = ["NAND rails", "display rails", "late boot path"];
  }

  return {
    found: true,
    pattern: classification,
    likelyStages: [stageHint],
    likelyFaultTypes,
    confidence,
    confidenceEvidence: buildCurrentConfidenceEvidence({
      current,
      classification,
      stageHint,
      checks,
    }),
  };
}