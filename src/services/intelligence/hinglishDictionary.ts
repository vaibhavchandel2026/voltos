export const HINGLISH_MAP: Record<string, string> = {
  "dead hai": "no_power",
  "on nahi ho raha": "no_power",
  "logo pe atak": "boot_loop",
  "restart ho raha": "boot_loop",
  "amp nahi": "no_charge_current",
  "charge show but amp nahi": "fake_charge",
  "heat aa raha": "thermal_activity",
  "current jump": "unstable_current",
  "no service": "baseband_issue",
  "network nahi": "baseband_issue"
};

export function normalizeHinglish(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  for (const key in HINGLISH_MAP) {
    if (lower.includes(key)) {
      matched.push(HINGLISH_MAP[key]);
    }
  }

  return matched;
}