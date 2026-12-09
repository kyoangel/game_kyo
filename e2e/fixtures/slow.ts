/**
 * Real-time budget multiplier. Game time is frame-bound (PlayScene clamps dt to 50 ms), and CI's 2-vCPU runner renders
 * WebGL in software (SwiftShader), so gameplay and overlay guards that take N seconds locally take several times
 * longer there. Locally 1x; on CI (or SLOW=<n>) the waits that depend on game time are stretched.
 */
export const SLOW = Number(process.env.SLOW ?? (process.env.CI ? 4 : 1));
export const slow = (ms: number): number => ms * SLOW;
