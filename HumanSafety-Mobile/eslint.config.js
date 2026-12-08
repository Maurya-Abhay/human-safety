const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([
  { ignores: ["dist/**", ".expo/**", "scripts/**", "node_modules/**", "android/**", "ios/**"] },
  expo,
  { rules: { "no-console": ["error", { allow: ["warn", "error"] }] } },
  // jest.mock() factories must use require() and be hoisted above imports.
  { files: ["tests/**"], rules: { "@typescript-eslint/no-require-imports": "off", "import/first": "off" } },
]);
