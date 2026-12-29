import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";

// The development build also compiles this file for the edge runtime. It drops an import
// only inside `if (process.env.NEXT_RUNTIME === "nodejs")`, not after an early return.
it("loads server code only inside the Node.js runtime branch", () => {
  const file = ts.createSourceFile("instrumentation.ts", readFileSync("instrumentation.ts", "utf8"), ts.ScriptTarget.Latest, true);
  const guarded: boolean[] = [];
  (function visit(node: ts.Node, inside: boolean) {
    if (ts.isImportDeclaration(node)) guarded.push(false);
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) guarded.push(inside);
    ts.forEachChild(node, (child) =>
      visit(child, inside || (ts.isIfStatement(node) && child === node.thenStatement &&
        node.expression.getText() === 'process.env.NEXT_RUNTIME === "nodejs"')));
  })(file, false);
  expect(guarded).toEqual([true]);
});
