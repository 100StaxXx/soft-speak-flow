import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function assertNativeInteractionCss(css) {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const selector of ["body.platform-native-ios *", ".companion-quick-launcher"]) {
    const guarded = rules.some(([, selectors, declarations]) => selectors.split(",").some(value => value.trim() === selector)
      && /(?:^|;)\s*-webkit-user-select\s*:\s*none(?:\s*!important)?\s*(?:;|$)/.test(declarations)
      && /(?:^|;)\s*-webkit-touch-callout\s*:\s*none(?:\s*!important)?\s*(?:;|$)/.test(declarations));
    if (!guarded) throw new Error(`Missing production iOS selection protection for ${selector}. Check build.cssTarget; esnext strips required WebKit prefixes.`);
  }
}

export function verifyNativeInteractionCss(directory) {
  const assets = path.join(directory, "assets");
  const css = readdirSync(assets).filter(name => name.endsWith(".css")).map(name => readFileSync(path.join(assets, name), "utf8")).join("\n");
  assertNativeInteractionCss(css);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  verifyNativeInteractionCss(path.resolve(process.argv[2] ?? "dist"));
  console.log("[native-interaction-css] Production WebKit selection protections verified.");
}
