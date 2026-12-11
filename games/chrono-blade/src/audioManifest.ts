import type { AudioManifest } from '@gf/game-kit';

const sfx = (name: string): string => `assets/audio/sfx-${name}.mp3`;
const music = (name: string): string => `assets/audio/music-${name}.mp3`;

/** Mastered Fantasy RPG Audio Manifest (-18 LUFS music, -14 LUFS SFX). */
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
    'music-normal': music('normal'),
    'music-normal-meadow': music('normal'),
    'music-normal-tundra': music('normal-frost-chronicle'),
    'music-normal-caldera': music('normal-inferno-saga'),
    'music-overdrive': music('overdrive'),
    'music-overdrive-meadow': music('overdrive'),
    'music-overdrive-tundra': music('overdrive-frost-chronicle'),
    'music-overdrive-caldera': music('overdrive-inferno-saga'),
    'music-rush': music('rush'),
    'music-chomp': music('chomp'),
  },
};
