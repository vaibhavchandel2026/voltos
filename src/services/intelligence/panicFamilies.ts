export type PanicFamily = {
  id: string;
  family: string;
  primaryKeywords: string[];
  supportingKeywords: string[];
  minimumPrimaryMatches: number;
  minimumTotalMatches: number;
  likelySections: string[];
  likelyRails: string[];
  likelyFaultTypes: string[];
  nextChecks: string[];
};

export const PANIC_FAMILIES: PanicFamily[] = [
  // === POWER & BOOT ===
  {
    id: "PANV2-001",
    family: "pmu_reset_clock",
    primaryKeywords: ["pmu", "reset", "watchdog", "alive", "cold_reset", "warm_reset"],
    supportingKeywords: ["panic", "clock", "32k", "power", "boot", "sequence", "timeout"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Power Generation & Distribution"],
    likelyRails: ["PP_VDD_MAIN", "PP1V8_ALWAYS", "PMU_CLK32K", "PP1V8_S4"],
    likelyFaultTypes: ["pmu_sequence_failure", "reset_issue", "clock_issue"],
    nextChecks: [
      "check PP_VDD_MAIN",
      "check PP1V8_ALWAYS",
      "check PMU_CLK32K",
      "check reset/alive lines",
      "inspect PMU solder joints"
    ]
  },
  {
    id: "PANV2-002",
    family: "thermal_throttle",
    primaryKeywords: ["thermal", "temperature", "overheat", "throttle", "tj_max"],
    supportingKeywords: ["shutdown", "panic", "hot", "cpu", "gpu", "die_temp", "sensor"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["SoC & Processing", "Power Generation & Distribution"],
    likelyRails: ["PP_GPU", "PP_CPU", "PP_SOC"],
    likelyFaultTypes: ["thermal_shutdown", "cooling_path_failure", "excessive_current_draw"],
    nextChecks: [
      "check for shorted decoupling caps near SoC",
      "inspect thermal paste / pad condition",
      "measure SoC power rails for overcurrent",
      "check for reball/reflow history"
    ]
  },

  // === STORAGE ===
  {
    id: "PANV2-003",
    family: "storage_nand",
    primaryKeywords: ["nand", "storage", "anfs", "filesystem", "apfs", "flash"],
    supportingKeywords: ["boot", "panic", "loop", "mount", "io", "read", "write", "data"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["NAND Flash", "Logic & Processing"],
    likelyRails: ["PP2V63_NAND", "PP0V9_NAND", "PP1V2_IO_NAND"],
    likelyFaultTypes: ["storage_power_failure", "nand_communication_failure", "boot_loop"],
    nextChecks: [
      "check PP2V63_NAND",
      "check PP0V9_NAND",
      "check PP1V2_IO_NAND",
      "compare restore behavior",
      "check NAND enable/reset lines"
    ]
  },

  // === MEMORY ===
  {
    id: "PANV2-004",
    family: "memory_dram",
    primaryKeywords: ["dram", "memory", "ram", "lpddr", "ecc", "memory_controller"],
    supportingKeywords: ["panic", "corruption", "page_fault", "kernel", "zone", "allocation"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["SoC & Processing", "Logic & Processing"],
    likelyRails: ["PP_SOC", "PP0V9_FIXED_SOC", "PP0V8_SOC_DRAM"],
    likelyFaultTypes: ["dram_failure", "memory_controller_fault", "soc_substrate_damage"],
    nextChecks: [
      "check SoC DRAM power rails",
      "run extended memory test if possible",
      "inspect SoC solder / substrate for damage",
      "check for prior drop/bend history"
    ]
  },

  // === CONNECTIVITY ===
  {
    id: "PANV2-005",
    family: "baseband_modem",
    primaryKeywords: ["baseband", "modem", "cellular", "radio", "bbe", "bbfw"],
    supportingKeywords: ["panic", "no service", "network", "imei", "rf", "sim", "carrier"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["RF & Cellular"],
    likelyRails: ["PP1V8_S2", "PP1V2_S2", "PP3V0_S2", "PP_BBPMU"],
    likelyFaultTypes: ["modem_power_failure", "baseband_fault", "network_section_instability"],
    nextChecks: [
      "check secondary rails (PP1V8_S2, PP1V2_S2)",
      "inspect baseband IC area",
      "check baseband PMU power",
      "compare with no-service symptoms"
    ]
  },
  {
    id: "PANV2-006",
    family: "wifi_bt",
    primaryKeywords: ["wifi", "bluetooth", "wlan", "bt", "80211", "muon", "wifichip"],
    supportingKeywords: ["panic", "firmware", "pcie", "module", "antenna", "no_wifi"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["WiFi & Bluetooth Module"],
    likelyRails: ["PP1V8_WLAN", "PP0V9_WLAN", "PP3V3_WLAN"],
    likelyFaultTypes: ["wifi_module_failure", "bt_firmware_crash", "pcie_link_failure"],
    nextChecks: [
      "check WiFi module power rails",
      "inspect WiFi IC solder joints",
      "check PCIe link to SoC",
      "test with known-good antenna flex"
    ]
  },
  {
    id: "PANV2-007",
    family: "nfc_express",
    primaryKeywords: ["nfc", "felica", "express", "pn80", "se", "secure_element"],
    supportingKeywords: ["panic", "payment", "transit", "field", "tag"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["NFC & Secure Element"],
    likelyRails: ["PP1V8_NFC", "PP_NFC_VDD"],
    likelyFaultTypes: ["nfc_controller_failure", "secure_element_fault", "antenna_path_issue"],
    nextChecks: [
      "check NFC power rails",
      "inspect NFC coil connection",
      "check SE communication lines",
      "test Apple Pay / transit functionality"
    ]
  },

  // === USB / CHARGING ===
  {
    id: "PANV2-008",
    family: "usb_charge",
    primaryKeywords: ["usb", "charge", "tristar", "hydra", "tigris", "charger"],
    supportingKeywords: ["panic", "power", "port", "accessory", "cc", "lightning", "typec"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Charging & Data Transfer"],
    likelyRails: ["PP_VDD_MAIN", "PP5V0_USB", "PP_BATT_VCC"],
    likelyFaultTypes: ["usb_controller_failure", "charging_ic_fault", "port_damage"],
    nextChecks: [
      "check Tristar/Hydra IC",
      "inspect charge port and flex",
      "check PP5V0_USB",
      "test with known-good cable and charger"
    ]
  },

  // === DISPLAY & TOUCH ===
  {
    id: "PANV2-009",
    family: "display_touch",
    primaryKeywords: ["display", "touch", "backlight", "oled", "lcd", "chestnut"],
    supportingKeywords: ["panic", "screen", "image", "panel", "fpc", "sage", "hx"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Display & Visual"],
    likelyRails: ["PP3V0_DISPLAY", "PP1V0_DISPLAY_VDD", "PP_DISP_S1", "PP1V8_TOUCH_S2", "PP5V7_SAGE_AVDDH"],
    likelyFaultTypes: ["display_power_failure", "touch_path_failure", "connector_fault", "backlight_failure"],
    nextChecks: [
      "check display rail family",
      "inspect display connector",
      "check backlight driver and coil",
      "test known-good display"
    ]
  },

  // === SENSORS & BIOMETRICS ===
  {
    id: "PANV2-010",
    family: "sensor_i2c",
    primaryKeywords: ["sensor", "i2c", "truedepth", "faceid", "lidar", "proximity"],
    supportingKeywords: ["panic", "missing", "timeout", "bus", "camera", "dot_projector"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Sensors & Biometrics", "Imaging"],
    likelyRails: ["PP1V8_S2", "PP3V0_S2", "PP2V8_CAM"],
    likelyFaultTypes: ["sensor_path_failure", "i2c_bus_fault", "flex_fault"],
    nextChecks: [
      "inspect sensor flex connector",
      "check I2C bus pull-ups",
      "test related module if safe",
      "check FaceID / TrueDepth cable"
    ]
  },

  // === AUDIO ===
  {
    id: "PANV2-011",
    family: "audio_codec",
    primaryKeywords: ["audio", "codec", "mic", "speaker", "cirrus", "cs42l"],
    supportingKeywords: ["panic", "route", "input", "output", "accessory", "headphone"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Audio & Feedback"],
    likelyRails: ["PP1V8_CODEC_VA_S2", "PP3V0_AUDIO"],
    likelyFaultTypes: ["audio_path_failure", "codec_power_issue", "peripheral_fault"],
    nextChecks: [
      "check PP1V8_CODEC_VA_S2",
      "inspect audio codec IC area",
      "test with known-good speaker/mic flex",
      "check for water damage near audio section"
    ]
  },

  // === CAMERA ===
  {
    id: "PANV2-012",
    family: "camera_isp",
    primaryKeywords: ["camera", "isp", "rear_cam", "front_cam", "h10isp", "ane"],
    supportingKeywords: ["panic", "capture", "focus", "lens", "module", "pcie", "mipi"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Camera & Imaging"],
    likelyRails: ["PP2V8_CAM_AVDD", "PP1V2_CAM", "PP1V8_CAM"],
    likelyFaultTypes: ["camera_power_failure", "isp_communication_fault", "flex_connector_issue"],
    nextChecks: [
      "check camera power rails",
      "inspect camera connector and flex",
      "test with known-good camera module",
      "check for ISP-related errors in panic"
    ]
  },

  // === GPU / GRAPHICS ===
  {
    id: "PANV2-013",
    family: "gpu_graphics",
    primaryKeywords: ["gpu", "graphics", "metal", "agx", "g11p", "g13p", "g14p"],
    supportingKeywords: ["panic", "render", "shader", "display", "frame", "hang"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["SoC & Processing", "Display & Visual"],
    likelyRails: ["PP_GPU", "PP_SOC", "PP0V9_FIXED_SOC"],
    likelyFaultTypes: ["gpu_hang", "soc_power_fault", "graphics_pipeline_failure"],
    nextChecks: [
      "check GPU power rail",
      "inspect SoC for thermal damage",
      "check for substrate cracks",
      "compare with known GPU panic signatures"
    ]
  },

  // === HAPTICS / VIBRATOR ===
  {
    id: "PANV2-014",
    family: "vibrator_haptic",
    primaryKeywords: ["haptic", "taptic", "vibrat", "drv2604", "motor"],
    supportingKeywords: ["panic", "feedback", "engine", "actuator"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["Haptics & Motor"],
    likelyRails: ["PP_LDO_TAPTIC"],
    likelyFaultTypes: ["haptic_driver_failure", "motor_fault", "flex_issue"],
    nextChecks: [
      "check Taptic Engine connector",
      "inspect haptic driver IC",
      "test with known-good Taptic Engine",
      "check for liquid/corrosion near motor"
    ]
  },

  // === GPS / LOCATION ===
  {
    id: "PANV2-015",
    family: "gps_gnss",
    primaryKeywords: ["gps", "gnss", "location", "corelocati", "geofence"],
    supportingKeywords: ["panic", "satellite", "fix", "position", "antenna"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 2,
    likelySections: ["GPS & Location"],
    likelyRails: ["PP1V8_GPS", "PP_RF_GPS"],
    likelyFaultTypes: ["gps_module_failure", "antenna_path_issue", "rf_section_fault"],
    nextChecks: [
      "check GPS power rail",
      "inspect GPS antenna path",
      "check RF switch / filter",
      "test location services in open area"
    ]
  },

  // === KERNEL / GENERIC ===
  {
    id: "PANV2-016",
    family: "kernel_generic",
    primaryKeywords: ["kernel", "xnu", "launchd", "kext", "mach"],
    supportingKeywords: ["panic", "trap", "fault", "exception", "abort", "assert"],
    minimumPrimaryMatches: 1,
    minimumTotalMatches: 3,
    likelySections: ["SoC & Processing"],
    likelyRails: ["PP_SOC", "PP0V9_FIXED_SOC", "PP_CPU"],
    likelyFaultTypes: ["kernel_fault", "soc_instability", "software_or_hardware_ambiguous"],
    nextChecks: [
      "check SoC power rails for stability",
      "attempt DFU restore to rule out software",
      "inspect SoC area for physical damage",
      "check for drop/bend history"
    ]
  },
];
