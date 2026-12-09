/**
 * Real-time budget multiplier. Game time is frame-bound (PlayScene clamps dt to 50 ms), and CI's 2-vCPU runner renders
 * WebGL in software (SwiftShader), so gameplay and overlay guards that take N seconds locally take several times
 * longer there. Locally 2x (parallel workers contend for the GPU process too); on CI 10x (or SLOW=<n>): the waits that depend on game time are stretched.
 */
export const SLOW = Number(process.env.SLOW ?? (process.env.CI ? 10 : 2));
export const slow = (ms: number): number => ms * SLOW;
