export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { syncSchedules } = await import("./lib/engine/scheduler");
    await syncSchedules();
  }
}
