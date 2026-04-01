export type RestoreStageHint = {
  id: string;
  hint: string;
  description: string;
  likelyFamilies: string[];
};

export const RESTORE_STAGE_RULES: RestoreStageHint[] = [
  {
    id: "RSTAGE-001",
    hint: "very_early_restore",
    description: "Fails very early in restore / device unstable before normal progress",
    likelyFamilies: ["early_boot_or_pmu", "usb_power_drop"]
  },
  {
    id: "RSTAGE-002",
    hint: "early_restore",
    description: "Fails in early restore / connection stage",
    likelyFamilies: ["usb_power_drop", "early_boot_or_pmu"]
  },
  {
    id: "RSTAGE-003",
    hint: "mid_restore",
    description: "Fails in middle stage / communication or storage likely",
    likelyFamilies: ["nand_data_path", "usb_power_drop"]
  },
  {
    id: "RSTAGE-004",
    hint: "late_restore",
    description: "Fails later in restore / NAND, baseband, or deeper boot stage",
    likelyFamilies: ["nand_data_path", "baseband_restore"]
  },
  {
    id: "RSTAGE-005",
    hint: "random_disconnect",
    description: "Restore progress not consistent / random disconnection",
    likelyFamilies: ["usb_power_drop"]
  }
];