import type { AudioManifest } from '@gf/game-kit';

const sfx = (name: string): string => `assets/audio/sfx-${name}.mp3`;
const music = (name: string): string => `assets/audio/music-${name}.mp3`;

/**
 * 16-bit Fantasy RPG Audio Manifest for Chrono Rush.
 * Includes 5 distinct World Overworld BGMs + 5 unique Boss Battle BGMs + Hurry-Up Rush + Village BGM.
 * Music mastered to -18 LUFS, SFX mastered to -14 LUFS (matching game-kit bus balance).
 * `click` keeps game-kit's crisp 30ms UI blip.
 */
export const AUDIO_MANIFEST: AudioManifest = {
  sfx: {
    nearMiss: sfx('nearMiss'),
    pickup: sfx('pickup'),
    shield: sfx('shield'),
    shieldBreak: sfx('shieldBreak'),
    death: sfx('death'),
    medal: sfx('medal'),
    rush: sfx('rush'),
    newBest: sfx('newBest'),
  },
  music: {
    // 5 World Overworld Themes (chrono-quest uses default `music-normal`)
    'music-normal': music('normal'),
    'music-normal-chrono-quest': music('normal'),
    'music-normal-frost-chronicle': music('normal-frost-chronicle'),
    'music-normal-inferno-saga': music('normal-inferno-saga'),
    'music-normal-cyber-neon': music('normal-cyber-neon'),
    'music-normal-celestial-fall': music('normal-celestial-fall'),

    // 5 Unique Boss Battle Themes (chrono-quest uses default `music-overdrive`)
    'music-overdrive': music('overdrive'),
    'music-overdrive-chrono-quest': music('overdrive'),
    'music-overdrive-frost-chronicle': music('overdrive-frost-chronicle'),
    'music-overdrive-inferno-saga': music('overdrive-inferno-saga'),
    'music-overdrive-cyber-neon': music('overdrive-cyber-neon'),
    'music-overdrive-celestial-fall': music('overdrive-celestial-fall'),

    // Final 10-Second Hurry-Up Sprint & Cozy Village Theme
    'music-rush': music('rush'),
    'music-chomp': music('chomp'),
  },
};
