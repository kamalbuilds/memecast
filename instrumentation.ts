export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startOrchestrator } = await import("./src/lib/orchestrator");
    const { startCleanupLoop } = await import("./src/lib/cleanup");
    startOrchestrator();
    startCleanupLoop();
  }
}
