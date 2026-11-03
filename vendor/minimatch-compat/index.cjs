"use strict";
// ESLint 9, @eslint/eslintrc and the React, import and jsx-a11y plugins call
// require("minimatch") as a function (the 3.x interface). No patched 3.x
// exists for GHSA-g3hv-75wg-m249, so this serves patched 11.x both ways.
const patched = require("minimatch-patched");
function minimatch(path, pattern, options) {
  return patched.minimatch(path, pattern, options);
}
for (const [name, value] of Object.entries(patched)) {
  if (name !== "__esModule") minimatch[name] = value;
}
minimatch.minimatch = minimatch;
minimatch.default = minimatch;
module.exports = minimatch;
