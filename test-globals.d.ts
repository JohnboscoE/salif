// Vitest's global test(), expect() and friends, for the type check only.
// Named here rather than in tsconfig "types", because Vercel's builder compiles api/index.ts
// one file at a time and cannot resolve a "types" list (it printed TS2688 for each entry).
/// <reference types="vitest/globals" />
