export const MODEL_ALIASES: Record<string, string[]> = {
  // iPhone 16 series
  "iPhone 16 Pro Max": ["16 pro max", "iphone 16 pro max", "16pm", "a3295", "a3296"],
  "iPhone 16 Pro": ["16 pro", "iphone 16 pro", "16p", "a3291", "a3292"],
  "iPhone 16 Plus": ["16 plus", "iphone 16 plus", "a3287", "a3288"],
  "iPhone 16": ["iphone 16", "a3283", "a3284"],
  // iPhone 15 series
  "iPhone 15 Pro Max": ["15 pro max", "iphone 15 pro max", "15pm", "a2849", "a3105"],
  "iPhone 15 Pro": ["15 pro", "iphone 15 pro", "15p", "a2848", "a3101"],
  "iPhone 15 Plus": ["15 plus", "iphone 15 plus", "a2847", "a3093"],
  "iPhone 15": ["iphone 15", "a2846", "a3089"],
  // iPhone 14 series
  "iPhone 14 Pro Max": ["14 pro max", "iphone 14 pro max", "14pm", "a2651", "a2893"],
  "iPhone 14 Pro": ["14 pro", "iphone 14 pro", "a2650", "a2889"],
  "iPhone 14 Plus": ["14 plus", "iphone 14 plus", "14p", "a2632", "a2885"],
  "iPhone 14": ["iphone 14", "a2649", "a2881"],
  // iPhone 13 series
  "iPhone 13 Pro Max": ["13 pro max", "iphone 13 pro max", "13pm", "a2643", "a2484"],
  "iPhone 13 Pro": ["13 pro", "iphone 13 pro", "13p", "a2638", "a2483"],
  "iPhone 13 Mini": ["13 mini", "iphone 13 mini", "a2628", "a2481"],
  "iPhone 13": ["iphone 13", "a2633", "a2482"],
  // iPhone 12 series
  "iPhone 12 Pro Max": ["12 pro max", "iphone 12 pro max", "12pm", "a2411", "a2342"],
  "iPhone 12 Pro": ["12 pro", "iphone 12 pro", "12p", "a2407", "a2341"],
  "iPhone 12 Mini": ["12 mini", "iphone 12 mini", "a2399", "a2176"],
  "iPhone 12": ["iphone 12", "a2403", "a2172"],
  // iPhone 11 series
  "iPhone 11 Pro Max": ["11 pro max", "iphone 11 pro max", "11pm", "a2218", "a2161"],
  "iPhone 11 Pro": ["11 pro", "iphone 11 pro", "11pro", "a2215", "a2160"],
  "iPhone 11": ["iphone 11", "a2221", "a2111"],
  // iPhone SE series
  "iPhone SE 3rd Gen": ["se 3", "iphone se 3", "se 2022", "se3", "a2783", "a2595"],
  "iPhone SE 2nd Gen": ["se 2", "iphone se 2", "se 2020", "se2", "a2296", "a2275"],
  "iPhone SE": ["iphone se", "se 1", "se1", "a1723", "a1662"],
  // iPhone X series
  "iPhone XS Max": ["xs max", "iphone xs max", "xsmax", "a2101", "a1921"],
  "iPhone XS": ["iphone xs", "xs", "a2097", "a1920"],
  "iPhone XR": ["iphone xr", "xr", "a2105", "a1984"],
  "iPhone X": ["iphone x", "x model", "iphonex", "a1901", "a1865"],
  // iPhone 8 series
  "iPhone 8 Plus": ["8 plus", "iphone 8 plus", "8p", "8+", "a1897", "a1864"],
  "iPhone 8": ["iphone 8", "a1905", "a1863"],
  // iPhone 7 series
  "iPhone 7 Plus": ["7 plus", "iphone 7 plus", "7p", "7+", "a1784", "a1661"],
  "iPhone 7": ["iphone 7", "a1778", "a1660"],
  // iPhone 6s series
  "iPhone 6s Plus": ["6s plus", "iphone 6s plus", "6sp", "a1687", "a1634"],
  "iPhone 6s": ["iphone 6s", "6s", "a1688", "a1633"],
  // iPhone 6 series
  "iPhone 6 Plus": ["6 plus", "iphone 6 plus", "6p", "a1524", "a1522"],
  "iPhone 6": ["iphone 6", "a1549", "a1586"],
};

export function detectModel(text: string): string | null {
  const lower = text.toLowerCase();

  for (const [model, aliases] of Object.entries(MODEL_ALIASES)) {
    if (aliases.some((a) => lower.includes(a))) {
      return model;
    }
  }

  return null;
}
