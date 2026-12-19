/** Test-only hooks, installed only in builds with NEXT_PUBLIC_TEST_HOOKS=1. */
export type TestHooks = { seek: (ms: number) => void };

export function installTestHooks(hooks: TestHooks): void {
  if (process.env.NEXT_PUBLIC_TEST_HOOKS !== "1") return;
  (window as unknown as { __dt: TestHooks }).__dt = hooks;
}
