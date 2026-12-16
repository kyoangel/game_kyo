import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { en } from "../../src/i18n/en";
import { zhTW } from "../../src/i18n/zh-TW";
import { chooseLanguage } from "../../src/i18n/locale";

function slots(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe("game copy", () => {
  it("uses the same keys and interpolation slots in both languages", () => {
    expect(Object.keys(zhTW).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(slots(zhTW[key]), key).toEqual(slots(en[key]));
    }
  });

  it("keeps the English copy free of Chinese", () => {
    expect(Object.values(en).join("\n")).not.toMatch(/\p{Script=Han}/u);
  });

  it("keeps the Chinese copy free of English apart from names and keys", () => {
    const properNamesAndKeys = /Math Merge 10|Game Center|App Store|Safari|WASD/g;
    for (const [key, text] of Object.entries(zhTW)) {
      expect(text.replace(/\{\w+\}/g, "").replace(properNamesAndKeys, ""), key).not.toMatch(/[A-Za-z]/);
    }
  });

  it("uses dictionary bindings for all scripted and static copy", () => {
    const html = readFileSync("index.html", "utf8");
    const markup = html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<!--.*?-->/gs, "");
    // Link previews need the shared game name before the app JavaScript loads.
    expect(markup).toContain(`<title>${en.appName}</title>`);
    const withoutPreviewTitle = markup.replace(`<title>${en.appName}</title>`, "");
    expect(withoutPreviewTitle).not.toMatch(/>([^<>]*[\p{L}][^<>]*)</u);
    expect(markup).not.toMatch(/\s(?:aria-label|title|alt|placeholder)="[^"]+"/);
    expect(markup).not.toMatch(/<script\b(?![^>]*\bsrc=)/);
    for (const [, key] of markup.matchAll(/\bdata-i18n(?:-[\w-]+)?="(\w+)"/g)) {
      expect(en, key).toHaveProperty(key);
    }
    expect(html).not.toMatch(/\bcontent:\s*["'][^"']*[\p{L}]/u);

    function scan(folder: string): void {
      for (const item of readdirSync(folder, { withFileTypes: true })) {
        const path = resolve(folder, item.name);
        if (item.isDirectory() && item.name !== "i18n") scan(path);
        if (!item.name.endsWith(".ts")) continue;
        const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
        function visit(node: ts.Node): void {
          if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
            expect(node.text, path).not.toMatch(/\p{Script=Han}/u);
          }
          if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
              ts.isPropertyAccessExpression(node.left) &&
              /^(textContent|innerText|innerHTML|title|ariaLabel|placeholder)$/.test(node.left.name.text)) {
            function textParts(part: ts.Node): void {
              if (ts.isStringLiteralLike(part) || ts.isTemplateLiteralToken(part)) {
                expect(part.text.replace(/<[^>]+>/g, ""), path).not.toMatch(/[A-Za-z]{2,}/);
              } else if (ts.isConditionalExpression(part)) {
                textParts(part.whenTrue);
                textParts(part.whenFalse);
              } else if (ts.isTemplateExpression(part)) {
                const markup = [part.head.text, ...part.templateSpans.map((span) => span.literal.text)].join("");
                expect(markup.replace(/<[^>]+>/g, ""), path).not.toMatch(/[A-Za-z]{2,}/);
              } else if (ts.isBinaryExpression(part) && part.operatorToken.kind === ts.SyntaxKind.PlusToken) {
                textParts(part.left);
                textParts(part.right);
              }
            }
            textParts(node.right);
          }
          ts.forEachChild(node, visit);
        }
        visit(source);
      }
    }
    scan("src");
  });
});

describe("language choice", () => {
  it.each([
    ["?lang=en", "zh-TW", "zh-HK", "en", "en"],
    ["?lang=zh-TW", "en", "en-US", "zh-TW", "zh-TW"],
    ["?lang=zh-CN", "en", "zh-TW", "en", null],
    ["", "zh-TW", "en-GB", "zh-TW", null],
    ["", "EN", "ZH-hant", "zh-TW", null],
    ["", null, "zh", "zh-TW", null],
    ["", null, "fr-FR", "en", null],
  ])("selects from %s, %s, %s", (search, saved, browser, expected, write) => {
    const storage = { getItem: vi.fn(() => saved), setItem: vi.fn() };
    expect(chooseLanguage(search, browser, () => storage)).toBe(expected);
    if (write) expect(storage.setItem).toHaveBeenCalledWith("gk:lang", write);
    else expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("honors a valid query or falls back to the browser when storage is blocked", () => {
    const blocked = () => { throw new Error("blocked"); };
    expect(chooseLanguage("?lang=en", "zh-TW", blocked)).toBe("en");
    expect(chooseLanguage("", "zh-TW", blocked)).toBe("zh-TW");
  });
});
