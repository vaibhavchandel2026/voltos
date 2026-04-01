export type BoardDamageResult = {
  detected: boolean;
  isBoardPhoto: boolean;
  damageTypes: string[];
  likelySections: string[];
  likelyRails: string[];
  confidence: number;
  confidenceEvidence: string[];
  replyText: string;
};

const BOARD_HINTS = [
  "board", "logic board", "connector", "corrosion", "burn", "missing",
  "pad", "water", "port", "flex", "microscope", "pcb", "solder",
  "lifted", "torn", "cracked", "shorted", "bridged", "reball",
];

type DamageRule = {
  keywords: string[];
  damageType: string;
  sections: string[];
  rails: string[];
  checks: string[];
};

const DAMAGE_RULES: DamageRule[] = [
  {
    keywords: ["corrosion", "water", "rust", "liquid", "pani", "geela"],
    damageType: "corrosion_water_damage",
    sections: ["Charging & Data Transfer", "Display & Backlight", "Sensors & Biometrics"],
    rails: ["PP_VDD_MAIN", "PP1V8_ALWAYS"],
    checks: ["clean corrosion area", "check nearby capacitors", "ultrasonic clean if heavy"],
  },
  {
    keywords: ["burn", "black", "hot spot", "jala", "overheating", "smoking"],
    damageType: "burn_short_damage",
    sections: ["Power Generation & Distribution", "Logic & Processing"],
    rails: ["PP_VDD_MAIN", "PP_SOC_S1", "PP_CPU_ECORE"],
    checks: ["thermal camera check", "resistance to ground on nearby rails", "inspect under microscope"],
  },
  {
    keywords: ["missing", "knocked", "component missing", "cap missing", "ukhad"],
    damageType: "missing_component",
    sections: ["Power Generation & Distribution", "Display & Backlight"],
    rails: [],
    checks: ["identify missing component from schematic", "check adjacent components", "donor board replacement"],
  },
  {
    keywords: ["connector", "pin", "flex", "fpc", "socket", "bent"],
    damageType: "connector_flex_damage",
    sections: ["Display & Backlight", "Charging & Data Transfer", "Sensors & Biometrics"],
    rails: [],
    checks: ["inspect connector pins under microscope", "test with known-good flex", "check for bent/broken pins"],
  },
  {
    keywords: ["pad", "trace", "lifted", "torn", "track", "broken line"],
    damageType: "pad_trace_damage",
    sections: ["Logic & Processing", "Power Generation & Distribution"],
    rails: [],
    checks: ["trace continuity test with multimeter", "jumper wire if trace broken", "repad if pad lifted"],
  },
  {
    keywords: ["short", "shorted", "bridged", "low resistance", "ground short"],
    damageType: "short_circuit",
    sections: ["Power Generation & Distribution", "NAND Flash"],
    rails: ["PP_VDD_MAIN", "PP1V8_ALWAYS", "PP2V63_NAND"],
    checks: ["inject voltage on shorted line", "thermal camera to find short location", "remove suspected component"],
  },
];

function classifyBoardPhoto(text: string): { isBoardPhoto: boolean; hints: string[] } {
  const lower = text.toLowerCase();
  const hints = BOARD_HINTS.filter((h) => lower.includes(h));
  return { isBoardPhoto: hints.length > 0, hints };
}

export function detectBoardDamage(input: {
  textHint?: string;
  extractedText?: string;
  model?: string | null;
}): BoardDamageResult {
  const combined = `${input.textHint || ""} ${input.extractedText || ""}`.toLowerCase();
  const board = classifyBoardPhoto(combined);

  if (!board.isBoardPhoto) {
    return {
      detected: false,
      isBoardPhoto: false,
      damageTypes: [],
      likelySections: [],
      likelyRails: [],
      confidence: 0,
      confidenceEvidence: ["no board photo indicators found"],
      replyText: "",
    };
  }

  const matched = DAMAGE_RULES.filter((rule) =>
    rule.keywords.some((k) => combined.includes(k))
  );

  const damageTypes = [...new Set(matched.map((m) => m.damageType))];
  const likelySections = [...new Set(matched.flatMap((m) => m.sections))];
  const likelyRails = [...new Set(matched.flatMap((m) => m.rails))];
  const checks = [...new Set(matched.flatMap((m) => m.checks))];
  const evidence = [
    `board hints: ${board.hints.join(", ")}`,
    ...matched.map((m) => `matched: ${m.damageType}`),
  ];

  let confidence = 30;
  if (board.hints.length >= 2) confidence = 60;
  if (board.hints.length >= 4) confidence = 75;
  if (damageTypes.length >= 1) confidence = Math.max(confidence, 70);
  if (damageTypes.length >= 2) confidence = Math.max(confidence, 82);

  const modelStr = input.model || "Unknown Model";

  const replyText = damageTypes.length
    ? [
        `Model: ${modelStr}`,
        `Board Damage Detected: ${damageTypes.map((d) => d.replace(/_/g, " ")).join(", ")}`,
        `Likely Section: ${likelySections.slice(0, 3).join(", ") || "Need More Data"}`,
        `Confidence: ${confidence}%`,
        "",
        "Possible Causes:",
        ...damageTypes.slice(0, 3).map((d) => `- ${d.replace(/_/g, " ")}`),
        "",
        "Next Checks:",
        ...checks.slice(0, 5).map((c) => `- ${c}`),
        ...(likelyRails.length ? ["", `Rails: ${likelyRails.slice(0, 5).join(", ")}`] : []),
      ].join("\n")
    : [
        `Model: ${modelStr}`,
        "Board photo detect hua but damage type unclear.",
        "",
        "Next Checks:",
        "- Closer photo with microscope bhejo",
        "- Damage area highlight karo",
        "- Which section me issue hai batao",
      ].join("\n");

  return {
    detected: damageTypes.length > 0,
    isBoardPhoto: true,
    damageTypes,
    likelySections,
    likelyRails,
    confidence,
    confidenceEvidence: evidence,
    replyText,
  };
}
