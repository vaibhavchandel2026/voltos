export function assetUrl(name: string) {
  const base = import.meta.env.BASE_URL || "./";
  return `${base.replace(/\/?$/, "/")}${name.replace(/^\//, "")}`;
}
