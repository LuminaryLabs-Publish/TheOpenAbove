import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.OPEN_ABOVE_STATIC==="1"?"./":"/TheOpenAbove/",
  resolve: {preserveSymlinks:true},
  build: {
    // The public query barrels re-export declarative Kit manifests. Only the
    // two imported operations are needed on the flight screen.
    rollupOptions: {
      output: { manualChunks: { three: ["three"] } },
      treeshake: {
        moduleSideEffects(id) {
          return !/\/nexusengine\/src\/core-domains\/(physics\/surfaces|render\/visibility)\/(index|kits\/[^/]+\/index|[^/]+-manifests)\.js$/.test(id);
        }
      }
    },
    outDir: "dist",
    emptyOutDir: true
  }
});
