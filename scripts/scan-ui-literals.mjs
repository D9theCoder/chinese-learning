/** Prints the English UI literals that components translate at render time:
 * table labels, ternary branches, `{cond && "..."}` text and strings passed to
 * set*Message/Error/Status setters. Used by extract-i18n-keys.py so the catalog
 * check does not depend on a hand-maintained list. */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const SETTER = /^set(Message|Error|Status|Notice|Feedback|Announcement)\w*$/;
const SKIP_ATTR = /^(className|key|id|href|src|type|role|variant|size|name|htmlFor|value|lang|data-.*|aria-(live|current|labelledby|describedby|pressed|expanded|hidden)|d|viewBox|fill|stroke|style|as|tone|side|align|position|inputMode|autoComplete|accept|target|rel|mode|kind|status|state|direction|slot)$/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, out);
    else if (file.endsWith(".tsx")) out.push(file);
  }
  return out;
}

const found = new Set();
for (const dir of process.argv.slice(2)) {
  for (const file of walk(dir)) {
    if (/components\/ui\/(?!StudyEmpty)/.test(file)) continue;
    const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    (function visit(node) {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        const text = node.text;
        const parent = node.parent;
        if (ts.isCallExpression(parent) && ts.isIdentifier(parent.expression)) {
          if (SETTER.test(parent.expression.text) && parent.arguments[0] === node && /^[A-Z{][^<>]*[a-z]{3}/.test(text)) found.add(text);
        } else if (
          /^[A-Z{][^<>]*[a-z]{3}/.test(text) && !/^[A-Z_]+$/.test(text) && /\s|^[A-Z][a-z]{3,}…?$/.test(text) && !/[一-鿿]/.test(text)
        ) {
          let ok = false;
          if (ts.isConditionalExpression(parent) && (parent.whenTrue === node || parent.whenFalse === node)) ok = true;
          else if (ts.isJsxExpression(parent) && ts.isJsxElement(parent.parent)) ok = true;
          else if (ts.isBinaryExpression(parent) && parent.right === node && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(parent.operatorToken.kind)) ok = true;
          else if (ts.isPropertyAssignment(parent) && ts.isObjectLiteralExpression(parent.parent)) ok = true;
          else if (ts.isReturnStatement(parent)) ok = true;
          if (ok) {
            let attr = parent;
            while (attr && !ts.isJsxAttribute(attr) && !ts.isSourceFile(attr) && !ts.isFunctionLike(attr)) attr = attr.parent;
            if (attr && ts.isJsxAttribute(attr) && SKIP_ATTR.test(attr.name.getText(sf))) ok = false;
          }
          if (ok) found.add(text);
        }
      }
      ts.forEachChild(node, visit);
    })(sf);
  }
}
console.log(JSON.stringify([...found].sort()));
