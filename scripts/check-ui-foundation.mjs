#!/usr/bin/env node
/**
 * Narrow, static UI-foundation policy for feature code.
 *
 * Scope: app/** and components/**, excluding components/ui/**.
 *
 * Enforced:
 * - Imports/re-exports of components/ui/native-select, and uses of aliases that
 *   come from that import.
 * - Raw intrinsic <button>, <input>, <select>, <textarea>, and <dialog>.
 * - Literal role="dialog|alertdialog|checkbox|switch|tab|tablist|tabpanel".
 * - Inline style fontFamily/fontSize in object literals, including a local
 *   `const style = {...}` identifier.
 * - Tailwind family drift in literal className strings: font-serif, font-mono,
 *   arbitrary font-[Arial]/font-[family-name:...], and
 *   font-(family-name:...) utilities. font-sans and weight utilities
 *   (font-bold, font-[650]) are allowed.
 * - Arbitrary Tailwind font sizes such as text-[13px] or text-[length:1rem] in
 *   literal className strings. Standard type-scale and icon-size utilities are
 *   allowed (text-sm, size-4, h-4, w-4).
 * - Invalid negative margin typos such as m--1 or mt--2.
 * - Tailwind child/descendant selector variants such as [&_p]: or [&_[data-slot=input]]:.
 * - Literal pixel radii in Tailwind utilities (rounded-[14px]) or inline style
 *   border*Radius properties.
 * - Any import or re-export of lucide-react, including in components/ui/**;
 *   interface icons come from components/icons.
 *
 * Deliberately allowed:
 * - Semantic <a>, <details>/<summary>, <fieldset>, tables, <audio>, <canvas>.
 * - Character-picker role="listbox"/role="option" compositions.
 * - status/alert/group/region and other non-widget roles.
 * - Inline geometry such as width, height, and transform.
 * - Documented typography classes (.zh, .pinyin, .small, .muted).
 *
 * Static limits (require visual/manual audit): namespace/dynamic import uses,
 * createElement calls, JSX spread attributes, conditional/computed style
 * objects, imported or function-returned style values, styles/roles assembled
 * from opaque expressions, computed/class-based typography overrides, and
 * implicit native widget semantics.
 *
 * Usage: node scripts/check-ui-foundation.mjs
 */
import { readFile, readdir } from "node:fs/promises";
import { posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const FEATURE_DIRS = ["app", "components"];
const PRIMITIVE_DIR = "components/ui";
const NATIVE_SELECT_MODULE = `${PRIMITIVE_DIR}/native-select`;

const BANNED_ELEMENTS = new Map([
  ["button", "Raw <button> is banned in feature code; use Button from components/ui/button, including links styled as actions."],
  ["input", "Raw <input> is banned in feature code; use Input from components/ui/input (with Field/LabeledField for labels)."],
  ["select", "Raw <select> is banned in feature code; use Select from components/ui/select."],
  ["textarea", "Raw <textarea> is banned in feature code; use Textarea from components/ui/textarea."],
  ["dialog", "Raw <dialog> is banned in feature code; use Dialog from components/ui/dialog."],
]);

const BANNED_ROLES = new Map([
  ["dialog", 'Hand-rolled role="dialog" is banned; use Dialog from components/ui/dialog.'],
  ["alertdialog", 'Hand-rolled role="alertdialog" is banned; use Dialog from components/ui/dialog for confirmation dialogs.'],
  ["checkbox", 'Hand-rolled role="checkbox" is banned; use Checkbox from components/ui/checkbox.'],
  ["switch", 'Hand-rolled role="switch" is banned; add and use an owned switch primitive in components/ui instead of recreating one.'],
  ["tab", 'Hand-rolled role="tab" is banned; use Tabs/TabsList/TabsTrigger/TabsContent from components/ui/tabs.'],
  ["tablist", 'Hand-rolled role="tablist" is banned; use TabsList from components/ui/tabs.'],
  ["tabpanel", 'Hand-rolled role="tabpanel" is banned; use TabsContent from components/ui/tabs.'],
]);

const FONT_PROPERTIES = new Map([
  ["fontFamily", "Inline style fontFamily bypasses the DESIGN.md display/body font stack; use the shared typography role instead."],
  ["fontSize", "Inline style fontSize bypasses DESIGN.md typography roles; use the headline/title/body/label/Chinese/pinyin role (existing class or primitive) instead."],
]);

const RADIUS_PROPERTIES = new Set([
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomLeftRadius",
  "borderBottomRightRadius",
  "borderStartStartRadius",
  "borderStartEndRadius",
  "borderEndStartRadius",
  "borderEndEndRadius",
]);

const CSS_LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|pt|pc|in|cm|mm|q|ch|ex|vw|vh|vmin|vmax|%)$/i;
const ARBITRARY_FONT_SIZE = /(?:^|:)!?text-\[([^\]]*)\](?:\/.*)?$/;
const BANNED_FONT_FAMILY = /(?:^|:)!?font-(?:serif|mono)$/;
const ARBITRARY_FONT_VALUE = /(?:^|:)!?font-\[([^\]]*)\]$/;
const ARBITRARY_FONT_WEIGHT = /^(?:weight:)?\d+(?:\.\d+)?$/;
const V4_FONT_FAMILY = /(?:^|:)!?font-\([^)]*family-name/;
const BANNED_NEGATIVE_MARGIN = /(?:^|:)!?m(?:[xytrblse])?--\d+(?:\.\d+)?$/;
const CHILD_SELECTOR_VARIANT = /(?:^|:)\[&(?:_|>|\*)/;
const ARBITRARY_RADIUS = /(?:^|:)!?rounded(?:-(?:tl|tr|bl|br|t|r|b|l|ss|se|es|ee))?-\[([^\]]+)\]$/;
// `rule` green is the copybook's printed grid; only copybook artefacts draw it.
const RULE_BORDER = /(?:^|:)!?border(?:-[xytrblse])?-rule(?:-guide)?(?:\/\d+)?$/;
// No file draws it today; list a path here to allow one.
const RULE_BORDER_FILES = new Set([]);
const PIXEL_LITERAL = /(?:^|[\s_/])(?:\d+(?:\.\d+)?|\.\d+)px(?:$|[\s_/])/i;

const HELP = `UI foundation check (static, narrow)

Usage:
  node scripts/check-ui-foundation.mjs
  node scripts/check-ui-foundation.mjs --help

Scope:
  app/** and components/**, excluding components/ui/**

Banned in feature code:
  - components/ui/native-select imports, re-exports, and alias uses
  - raw intrinsic <button>, <input>, <select>, <textarea>, <dialog>
  - literal role="dialog|alertdialog|checkbox|switch|tab|tablist|tabpanel"
  - inline style fontFamily or fontSize
  - Tailwind family drift: font-serif, font-mono, font-[Arial],
    font-[family-name:...], font-(family-name:...)
  - literal Tailwind font sizes such as text-[13px]
  - invalid negative margin utilities such as m--1 or mt--2
  - child selector variants in feature code such as [&_p]: or [&_[data-slot=input]]:
  - literal pixel radii such as rounded-[14px] or style={{ borderRadius: "14px" }}

Allowed:
  - semantic links, details/summary, fieldset, source tables, audio, canvas
  - character-picker role="listbox"/role="option" compositions
  - status/alert/group/region roles
  - non-typographic inline geometry (width, height, transform, ...)
  - documented typography classes (.zh, .pinyin, .small, .muted)
  - font-sans, weight utilities (font-bold, font-[650])
  - standard Tailwind type scale and icon sizing (text-sm, size-*, h-*, w-*)
  - role-based radii: rounded-(--radius), rounded-(--radius-control), rounded-(--radius-cell)

Not enforced statically (visual/manual audit):
  - namespace/dynamic import uses, createElement, JSX spreads
  - conditional/computed/imported style objects and class strings
  - computed or class-based typography overrides
  - implicit native widget semantics without an explicit element or role
`;

function toPosix(value) {
  return value.split(sep).join("/");
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortViolations(violations) {
  return violations.sort(
    (left, right) =>
      compareText(left.file, right.file) ||
      left.line - right.line ||
      left.column - right.column ||
      compareText(left.code, right.code) ||
      compareText(left.message, right.message),
  );
}

async function collectFeatureFiles(includePrimitives = false) {
  const files = [];
  for (const directory of FEATURE_DIRS) {
    const entries = await readdir(resolve(ROOT, directory), {
      recursive: true,
      withFileTypes: true,
    });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const parent = entry.parentPath ?? entry.path;
      if (!parent) continue;
      const path = toPosix(relative(ROOT, resolve(parent, entry.name)));
      if (!/\.(ts|tsx)$/.test(path)) continue;
      if (!includePrimitives && (path === PRIMITIVE_DIR || path.startsWith(`${PRIMITIVE_DIR}/`))) continue;
      files.push(path);
    }
  }
  return [...new Set(files)].sort(compareText);
}

const LUCIDE_MESSAGE = "lucide-react is removed; import the owned icons from @/components/icons.";

function isLucideSpecifier(specifier) {
  return specifier === "lucide-react" || specifier.startsWith("lucide-react/");
}

function nativeSelectSpecifier(filePath, specifier) {
  let path;
  if (specifier.startsWith("@/")) path = specifier.slice(2);
  else if (specifier.startsWith("./") || specifier.startsWith("../")) {
    path = posix.normalize(posix.join(posix.dirname(filePath), specifier));
  } else return false;
  return path.replace(/\.(tsx?|jsx?|mjs|cjs)$/, "") === NATIVE_SELECT_MODULE;
}

function unwrap(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function propertyName(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  return null;
}

function staticString(initializer) {
  if (!initializer) return null;
  if (ts.isStringLiteral(initializer) || ts.isNoSubstitutionTemplateLiteral(initializer)) {
    return initializer.text;
  }
  if (ts.isJsxExpression(initializer) && initializer.expression) {
    const expression = unwrap(initializer.expression);
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      return expression.text;
    }
  }
  return null;
}

function attributeExpression(initializer) {
  if (!initializer) return null;
  if (ts.isJsxExpression(initializer)) return initializer.expression ?? null;
  return initializer;
}

function styleObjects(expression, checker) {
  const node = unwrap(expression);
  if (ts.isObjectLiteralExpression(node)) return [node];
  if (!ts.isIdentifier(node)) return [];
  try {
    const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration;
    if (declaration && ts.isVariableDeclaration(declaration) && declaration.initializer) {
      const initializer = unwrap(declaration.initializer);
      if (ts.isObjectLiteralExpression(initializer)) return [initializer];
    }
  } catch {
    return [];
  }
  return [];
}

function arbitraryFontSize(token) {
  const match = ARBITRARY_FONT_SIZE.exec(token);
  if (!match) return false;
  return match[1].startsWith("length:") || CSS_LENGTH.test(match[1]);
}

function bannedFontFamily(token) {
  if (BANNED_FONT_FAMILY.test(token)) return token;
  const arbitrary = ARBITRARY_FONT_VALUE.exec(token);
  if (arbitrary && !ARBITRARY_FONT_WEIGHT.test(arbitrary[1])) return token;
  if (V4_FONT_FAMILY.test(token)) return token;
  return null;
}

function literalPixelRadius(token) {
  const match = ARBITRARY_RADIUS.exec(token);
  if (!match) return false;
  return PIXEL_LITERAL.test(match[1]);
}

function isIconTag(tagName) {
  return ts.isIdentifier(tagName) && (tagName.text === "svg" || tagName.text.endsWith("Icon"));
}

function scanSourceFile(sourceFile, filePath, checker, report) {
  const aliases = new Set();
  const seen = new Set();

  function add(node, code, message) {
    const start = node.getStart(sourceFile);
    const key = `${start}:${code}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(start);
    report({ file: filePath, line: line + 1, column: character + 1, code, message });
  }

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) {
      const specifier = ts.isStringLiteral(statement.moduleSpecifier) ? statement.moduleSpecifier.text : null;
      if (specifier && isLucideSpecifier(specifier)) add(statement.moduleSpecifier, "lucide-import", LUCIDE_MESSAGE);
      if (!specifier || !nativeSelectSpecifier(filePath, specifier)) continue;
      add(statement.moduleSpecifier, "native-select-import",
        "Do not import components/ui/native-select; use the shared Select primitive from components/ui/select.");
      const clause = statement.importClause;
      if (clause?.name) aliases.add(clause.name.text);
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) aliases.add(element.name.text);
      }
    } else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier) {
      const specifier = ts.isStringLiteral(statement.moduleSpecifier) ? statement.moduleSpecifier.text : null;
      if (specifier && isLucideSpecifier(specifier)) add(statement.moduleSpecifier, "lucide-import", LUCIDE_MESSAGE);
      if (specifier && nativeSelectSpecifier(filePath, specifier)) {
        add(statement.moduleSpecifier, "native-select-import",
          "Do not re-export components/ui/native-select; use the shared Select primitive from components/ui/select.");
      }
    }
  }

  function inspectStyle(expression, iconTag) {
    for (const objectLiteral of styleObjects(expression, checker)) {
      for (const property of objectLiteral.properties) {
        if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) continue;
        const name = ts.isPropertyAssignment(property) ? propertyName(property.name) : property.name.text;
        const message = name ? FONT_PROPERTIES.get(name) : null;
        if (message && !(iconTag && name === "fontSize")) {
          add(property.name, "inline-font", message);
        }
        if (name && RADIUS_PROPERTIES.has(name) && ts.isPropertyAssignment(property)) {
          const val = unwrap(property.initializer);
          const isNumericNonZero = ts.isNumericLiteral(val) && Number(val.text) !== 0;
          const isPxString =
            (ts.isStringLiteral(val) || ts.isNoSubstitutionTemplateLiteral(val)) && PIXEL_LITERAL.test(val.text);
          if (isNumericNonZero || isPxString) {
            add(
              property.name,
              "inline-radius",
              `Inline style ${name} uses a literal pixel radius; use DESIGN.md radius roles (--radius, --radius-control, --radius-cell) via CSS/Tailwind instead.`,
            );
          }
        }
      }
    }
  }

  function checkClassTokens(node, text, iconTag) {
    for (const token of text.split(/\s+/)) {
      if (!token) continue;
      if (bannedFontFamily(token)) {
        add(node, "tailwind-font-family",
          `Tailwind font-family utility "${token}" bypasses the canonical DESIGN.md stack; use font-sans and weight utilities (font-bold, font-[650]) instead.`);
      } else if (!iconTag && arbitraryFontSize(token)) {
        add(node, "tailwind-font-size",
          `Arbitrary Tailwind font-size "${token}" bypasses DESIGN.md typography roles; use an existing role (such as .zh, .pinyin, .small, or a heading/body class) or size-*/h-*/w-* for icons.`);
      }
      if (BANNED_NEGATIVE_MARGIN.test(token)) {
        add(node, "negative-margin-syntax",
          `Negative margin utility "${token}" uses invalid double-hyphen syntax; use "-m-*" instead.`);
      }
      if (CHILD_SELECTOR_VARIANT.test(token)) {
        add(node, "child-selector-variant",
          `Child selector "${token}" is banned in feature code; pass className directly to the child element or use an owned primitive in components/ui.`);
      }
      if (RULE_BORDER.test(token) && !RULE_BORDER_FILES.has(filePath)) {
        add(node, "rule-border",
          `"${token}" draws the printed grid green around a container; containers are paper with no outline (DESIGN.md "Cards / Containers"). Use tone or a muted well instead.`);
      }
      if (literalPixelRadius(token)) {
        add(node, "literal-pixel-radius",
          `Literal pixel radius "${token}" bypasses DESIGN.md radius roles; use rounded-(--radius), rounded-(--radius-control), rounded-(--radius-cell), or a named Tailwind radius token.`);
      }
    }
  }

  function inspectClassName(expression, iconTag, visited = new Set()) {
    if (!expression) return;
    const node = unwrap(expression);
    if (visited.has(node)) return;
    visited.add(node);

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      checkClassTokens(node, node.text, iconTag);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      checkClassTokens(node, node.head.text, iconTag);
      for (const span of node.templateSpans) {
        checkClassTokens(node, span.literal.text, iconTag);
      }
      return;
    }
    if (ts.isConditionalExpression(node)) {
      inspectClassName(node.whenTrue, iconTag, visited);
      inspectClassName(node.whenFalse, iconTag, visited);
      return;
    }
    if (ts.isBinaryExpression(node)) {
      inspectClassName(node.left, iconTag, visited);
      inspectClassName(node.right, iconTag, visited);
      return;
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) inspectClassName(element, iconTag, visited);
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression);
      if (ts.isIdentifier(callee) && (callee.text === "cn" || callee.text === "clsx" || callee.text === "twMerge")) {
        for (const arg of node.arguments) inspectClassName(arg, iconTag, visited);
      }
      return;
    }
    if (ts.isIdentifier(node)) {
      try {
        const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration;
        if (declaration && ts.isVariableDeclaration(declaration) && declaration.initializer) {
          inspectClassName(declaration.initializer, iconTag, visited);
        }
      } catch {
        // Ignore resolution errors in isolated checks.
      }
    }
  }

  function inspectTag(tagName) {
    if (!ts.isIdentifier(tagName)) return;
    const message = BANNED_ELEMENTS.get(tagName.text);
    if (message) add(tagName, "raw-control", message);
    if (aliases.has(tagName.text)) {
      add(tagName, "native-select-usage",
        "NativeSelect is banned in feature code; use Select from components/ui/select.");
    }
  }

  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (/[Cc]lass(?:es)?$/.test(node.name.text)) {
        inspectClassName(node.initializer, false);
      }
    } else if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      inspectTag(node.tagName);
      const iconTag = isIconTag(node.tagName);
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute)) continue;
        const name = attribute.name.getText(sourceFile);
        if (name === "role") {
          const value = staticString(attribute.initializer);
          const message = value ? BANNED_ROLES.get(value.trim().toLowerCase()) : null;
          if (message) add(attribute.name, "custom-widget-role", message);
        } else if (name === "style") {
          inspectStyle(attributeExpression(attribute.initializer), iconTag);
        } else if (name === "className") {
          inspectClassName(attributeExpression(attribute.initializer), iconTag);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

/**
 * Check one source file. Pure: reads no filesystem and starts no process.
 * `fileName` is used for parsing/relative-import resolution; `options.filePath`
 * overrides the reported path. Returns violations sorted by file:line:column.
 */
export function checkSource(fileName, sourceText, options = {}) {
  if (typeof sourceText !== "string") {
    throw new TypeError("checkSource requires source text.");
  }
  const filePath = toPosix(options.filePath ?? fileName);
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    /\.tsx$/i.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const program = ts.createProgram({
    rootNames: [fileName],
    options: {
      noEmit: true,
      allowJs: false,
      skipLibCheck: true,
      noResolve: true,
      noLib: true,
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      types: [],
    },
    host: {
      getSourceFile: (name) => (name === fileName ? sourceFile : undefined),
      getDefaultLibFileName: () => "lib.d.ts",
      writeFile: () => undefined,
      getCurrentDirectory: () => posix.dirname(filePath) || ".",
      getCanonicalFileName: (name) => name,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => "\n",
      fileExists: (name) => name === fileName,
      readFile: () => undefined,
    },
  });
  const checkedFile = program.getSourceFile(fileName) ?? sourceFile;
  const violations = [];
  scanSourceFile(checkedFile, filePath, program.getTypeChecker(), (violation) => violations.push(violation));
  return sortViolations(violations);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(HELP);
    return;
  }
  if (args.length) {
    process.stderr.write(`Unknown argument: ${args[0]}\n\n${HELP}`);
    process.exitCode = 2;
    return;
  }

  const relativeFiles = await collectFeatureFiles();
  if (!relativeFiles.length) {
    process.stderr.write("UI foundation check found no feature files to scan.\n");
    process.exitCode = 1;
    return;
  }
  const violations = [];
  for (const file of relativeFiles) {
    const sourceText = await readFile(resolve(ROOT, file), "utf8");
    violations.push(...checkSource(file, sourceText, { filePath: file }));
  }
  // Primitives are exempt from feature rules but not from the icon-set rule.
  const primitiveFiles = (await collectFeatureFiles(true)).filter((file) => !relativeFiles.includes(file));
  for (const file of primitiveFiles) {
    const sourceText = await readFile(resolve(ROOT, file), "utf8");
    violations.push(
      ...checkSource(file, sourceText, { filePath: file }).filter((violation) => violation.code === "lucide-import"),
    );
  }
  const sorted = sortViolations(violations);

  if (!sorted.length) {
    process.stdout.write(`UI foundation check passed: ${relativeFiles.length} feature files scanned; no banned controls, native-select uses, font overrides, arbitrary font sizes, m--N margins, child selectors, rule-green container borders, or literal pixel radii.\n`);
    return;
  }

  const files = new Set(sorted.map((violation) => violation.file));
  process.stderr.write(`UI foundation check failed: ${sorted.length} violation(s) in ${files.size} feature file(s).\n\n`);
  for (const violation of sorted) {
    process.stderr.write(`${violation.file}:${violation.line}:${violation.column} [${violation.code}] ${violation.message}\n`);
  }
  const counts = new Map();
  for (const violation of sorted) counts.set(violation.code, (counts.get(violation.code) ?? 0) + 1);
  process.stderr.write(`\nBy rule: ${[...counts.entries()]
    .sort(([left], [right]) => compareText(left, right))
    .map(([code, count]) => `${code} (${count})`)
    .join(", ")}\n`);
  process.stderr.write("Feature code must use owned primitives from components/ui; components/ui is the only exempt boundary.\n");
  process.exitCode = 1;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath && invokedPath === fileURLToPath(import.meta.url)) {
  await main();
}
