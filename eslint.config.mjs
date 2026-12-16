import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next 16 ships flat configs, so they're used directly
// (the old FlatCompat bridge crashes on them).
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The 3D hero mutates three.js objects every frame (useFrame) and builds
    // geometry in useMemo: the normal react-three-fiber pattern. These React
    // Compiler rules read that as a bug, and this project doesn't use the
    // compiler, so they're off for the 3D files only.
    files: ["src/components/Hero/**"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
