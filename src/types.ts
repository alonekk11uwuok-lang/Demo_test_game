/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum PlayerState {
  IDLE = 'idle',
  WALK = 'walk',
  ATTACK = 'attack',
  DANCE = 'dance',
}

export interface GameSettings {
  musicVolume: number; // 0 to 1
  sfxVolume: number;   // 0 to 1
  soundEnabled: boolean;
  controlPreset: 'WASD' | 'Arrows' | 'Custom';
  showControlsOverlay: boolean;
  keyBindings: {
    up: string;
    down: string;
    left: string;
    right: string;
    attack: string;
    skill: string;
    dance: string;
  };
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  score: number;
  kills: number;
  level: number;
}
