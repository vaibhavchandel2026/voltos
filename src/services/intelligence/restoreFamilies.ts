export type RestoreFamily = {
  id: string;
  family: string;
  errorCodes: string[];
  percentHints: Array<number | string>;
  primaryIndicators: string[];
  supportingIndicators: string[];
  likelySections: string[];
  likelyRails: string[];
  likelyFaultTypes: string[];
  falsePositiveChecks: string[];
  nextChecks: string[];
};

export const RESTORE_FAMILIES: RestoreFamily[] = [
  // === NAND / STORAGE ===
  {
    id: "RESV2-001",
    family: "nand_data_path",
    errorCodes: ["4013", "4014"],
    percentHints: ["mid_restore", "late_restore"],
    primaryIndicators: ["4013", "4014", "nand", "storage", "data"],
    supportingIndicators: ["boot loop", "logo", "restore", "communication"],
    likelySections: ["NAND Flash", "Logic & Processing"],
    likelyRails: ["PP2V63_NAND", "PP0V9_NAND", "PP1V2_IO_NAND"],
    likelyFaultTypes: ["nand_power_failure", "storage_communication_failure", "late_boot_failure"],
    falsePositiveChecks: [
      "try known-good cable",
      "try another USB port",
      "try another PC"
    ],
    nextChecks: [
      "check PP2V63_NAND",
      "check PP0V9_NAND",
      "check PP1V2_IO_NAND",
      "compare panic / boot loop history"
    ]
  },

  // === USB / CONNECTION ===
  {
    id: "RESV2-002",
    family: "usb_power_drop",
    errorCodes: ["9"],
    percentHints: ["early_restore", "random_disconnect"],
    primaryIndicators: ["error 9", "usb", "disconnect", "power drop"],
    supportingIndicators: ["cable", "port", "restart", "drop"],
    likelySections: ["Charging & Data Transfer", "Power Generation & Distribution"],
    likelyRails: ["PP_VDD_MAIN", "PP5V0_USB"],
    likelyFaultTypes: ["usb_instability", "power_drop", "connection_failure"],
    falsePositiveChecks: [
      "try known-good cable",
      "clean charge port",
      "test another PC"
    ],
    nextChecks: [
      "inspect charge port path",
      "check Tristar/Hydra IC",
      "check main rail stability",
      "observe disconnect timing"
    ]
  },

  // === BASEBAND / MODEM ===
  {
    id: "RESV2-003",
    family: "baseband_restore",
    errorCodes: ["-1"],
    percentHints: ["late_restore"],
    primaryIndicators: ["-1", "baseband", "modem", "imei"],
    supportingIndicators: ["no service", "network", "radio", "cellular"],
    likelySections: ["RF & Cellular"],
    likelyRails: ["PP1V8_S2", "PP1V2_S2", "PP3V0_S2", "PP_BBPMU"],
    likelyFaultTypes: ["baseband_failure", "modem_power_issue", "network_section_fault"],
    falsePositiveChecks: [
      "confirm no-service history before restore",
      "retest with known-good cable"
    ],
    nextChecks: [
      "check secondary rails",
      "inspect baseband area for damage",
      "check baseband PMU",
      "compare with network symptoms"
    ]
  },

  // === EARLY BOOT / PMU ===
  {
    id: "RESV2-004",
    family: "early_boot_or_pmu",
    errorCodes: ["2009", "14"],
    percentHints: ["very_early_restore", "device_not_stable"],
    primaryIndicators: ["2009", "14", "power", "pmu", "unstable"],
    supportingIndicators: ["dead", "restart", "disconnect", "stuck"],
    likelySections: ["Power Generation & Distribution"],
    likelyRails: ["PP_VDD_MAIN", "PP1V8_ALWAYS", "PMU_CLK32K"],
    likelyFaultTypes: ["pmu_sequence_failure", "power_instability", "clock_issue"],
    falsePositiveChecks: [
      "test with stable battery/power path",
      "try different USB setup"
    ],
    nextChecks: [
      "check PP_VDD_MAIN",
      "check PP1V8_ALWAYS",
      "check PMU clock and reset lines",
      "inspect for cold solder joints on PMU"
    ]
  },

  // === DFU FAILURES ===
  {
    id: "RESV2-005",
    family: "dfu_communication",
    errorCodes: ["4005", "1"],
    percentHints: ["very_early_restore", "dfu_entry"],
    primaryIndicators: ["4005", "error 1", "dfu", "recovery", "ibec", "ibss"],
    supportingIndicators: ["stuck", "loop", "won't restore", "can't enter dfu"],
    likelySections: ["SoC & Processing", "NAND Flash"],
    likelyRails: ["PP_SOC", "PP0V9_FIXED_SOC", "PP2V63_NAND"],
    likelyFaultTypes: ["dfu_protocol_failure", "soc_communication_fault", "nand_boot_failure"],
    falsePositiveChecks: [
      "try different computer and cable",
      "confirm DFU entry method is correct",
      "check if device is detected in DFU mode at all"
    ],
    nextChecks: [
      "check SoC power rails",
      "check NAND power rails",
      "inspect for physical damage near SoC",
      "try DFU with DC power supply monitoring"
    ]
  },

  // === SOFTWARE-ONLY INDICATORS ===
  {
    id: "RESV2-006",
    family: "software_corruption",
    errorCodes: ["3194", "17", "1110", "3004"],
    percentHints: ["mid_restore", "late_restore"],
    primaryIndicators: ["3194", "17", "1110", "tss", "signing", "server"],
    supportingIndicators: ["hosts", "firewall", "ipsw", "download"],
    likelySections: [],
    likelyRails: [],
    likelyFaultTypes: ["software_issue", "signing_failure", "network_environment_issue"],
    falsePositiveChecks: [
      "check hosts file for apple server blocks",
      "try different network (no VPN/proxy)",
      "download fresh IPSW manually",
      "try different iTunes/Finder version"
    ],
    nextChecks: [
      "verify IPSW matches device model exactly",
      "check internet connectivity to Apple servers",
      "try restore on different computer/network",
      "if persists, may indicate hardware after all — check NAND"
    ]
  },

  // === SoC / CPU FAILURES ===
  {
    id: "RESV2-007",
    family: "soc_cpu_failure",
    errorCodes: ["40", "9", "4013"],
    percentHints: ["very_early_restore", "mid_restore"],
    primaryIndicators: ["soc", "cpu", "processor", "a11", "a12", "a13", "a14", "a15", "a16", "a17"],
    supportingIndicators: ["hot", "dead", "no response", "stuck apple logo"],
    likelySections: ["SoC & Processing"],
    likelyRails: ["PP_SOC", "PP_CPU", "PP_GPU", "PP0V9_FIXED_SOC"],
    likelyFaultTypes: ["soc_failure", "cpu_power_fault", "substrate_crack"],
    falsePositiveChecks: [
      "rule out NAND first (error 40 overlaps)",
      "check for prior reball/reflow history"
    ],
    nextChecks: [
      "check all SoC power rails",
      "thermal camera on SoC during boot attempt",
      "inspect SoC area under microscope",
      "check for board flex/bend near SoC"
    ]
  },

  // === DISPLAY DURING RESTORE ===
  {
    id: "RESV2-008",
    family: "display_restore_failure",
    errorCodes: ["4013", "4014"],
    percentHints: ["late_restore"],
    primaryIndicators: ["display", "screen", "black", "no image", "backlight"],
    supportingIndicators: ["restore complete", "done but black", "itunes says done"],
    likelySections: ["Display & Visual"],
    likelyRails: ["PP3V0_DISPLAY", "PP1V0_DISPLAY_VDD", "PP5V7_SAGE_AVDDH"],
    likelyFaultTypes: ["display_power_failure", "backlight_failure", "connector_fault"],
    falsePositiveChecks: [
      "test with known-good display",
      "check if device makes sounds (alive but no display)"
    ],
    nextChecks: [
      "check display power rails",
      "check backlight circuit (coil, diode, driver)",
      "inspect display connector for damage",
      "verify with external display if possible"
    ]
  },

  // === WIFI / BT FIRMWARE ===
  {
    id: "RESV2-009",
    family: "wifi_bt_firmware",
    errorCodes: ["9", "4013"],
    percentHints: ["late_restore"],
    primaryIndicators: ["wifi", "bluetooth", "no wifi", "greyed out", "wlan"],
    supportingIndicators: ["restore", "firmware", "module", "searching"],
    likelySections: ["WiFi & Bluetooth Module"],
    likelyRails: ["PP1V8_WLAN", "PP0V9_WLAN", "PP3V3_WLAN"],
    likelyFaultTypes: ["wifi_firmware_failure", "bt_module_fault", "pcie_link_failure"],
    falsePositiveChecks: [
      "try full DFU restore first",
      "check if WiFi was greyed out before restore"
    ],
    nextChecks: [
      "check WiFi module power rails",
      "inspect WiFi IC solder joints",
      "check PCIe link between WiFi and SoC",
      "consider WiFi IC replacement if rails are good"
    ]
  },

  // === BATTERY / CHARGING PATH ===
  {
    id: "RESV2-010",
    family: "battery_charge_path",
    errorCodes: ["29"],
    percentHints: ["random_disconnect", "early_restore"],
    primaryIndicators: ["battery", "29", "charge", "not charging", "drain"],
    supportingIndicators: ["percentage", "swollen", "connector", "gas gauge"],
    likelySections: ["Charging & Data Transfer", "Power Generation & Distribution"],
    likelyRails: ["PP_BATT_VCC", "PP_VDD_MAIN", "PP5V0_USB"],
    likelyFaultTypes: ["battery_path_failure", "gas_gauge_fault", "charging_ic_issue"],
    falsePositiveChecks: [
      "test with known-good battery",
      "check battery connector pins",
      "verify battery health in diagnostics"
    ],
    nextChecks: [
      "check battery connector and flex",
      "check gas gauge IC",
      "check Tigris / charging IC",
      "measure battery voltage directly"
    ]
  },

  // === FACE ID / BIOMETRIC ===
  {
    id: "RESV2-011",
    family: "biometric_security",
    errorCodes: ["4013"],
    percentHints: ["late_restore"],
    primaryIndicators: ["faceid", "touch id", "biometric", "sep", "secure_enclave"],
    supportingIndicators: ["activation", "pair", "restore", "unable to activate"],
    likelySections: ["Sensors & Biometrics", "SoC & Processing"],
    likelyRails: ["PP1V8_S2", "PP3V0_S2"],
    likelyFaultTypes: ["sep_pairing_failure", "biometric_module_fault", "security_chain_break"],
    falsePositiveChecks: [
      "confirm original FaceID/TouchID module is installed",
      "check if this is a third-party replacement"
    ],
    nextChecks: [
      "verify original biometric module is connected",
      "check sensor flex connector",
      "inspect for prior repair/swap history",
      "SEP-paired components cannot be replaced without pairing"
    ]
  },
];
