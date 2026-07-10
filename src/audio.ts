/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameSettings } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmInterval: number | null = null;
  private isBgmPlaying: boolean = false;
  
  // Audio nodes for volume control
  private bgmGainNode: GainNode | null = null;
  private sfxGainNode: GainNode | null = null;
  
  private settings: GameSettings = {
    musicVolume: 0.5,
    sfxVolume: 0.6,
    soundEnabled: true,
    controlPreset: 'WASD',
    showControlsOverlay: true,
    keyBindings: {
      up: 'KeyW',
      down: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      attack: 'KeyP',
      skill: 'KeyO',
      dance: 'KeyY',
    },
  };

  constructor() {
    // Lazy initialisation on first interaction
  }

  private init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.bgmGainNode = this.ctx.createGain();
      this.sfxGainNode = this.ctx.createGain();
      
      this.bgmGainNode.connect(this.ctx.destination);
      this.sfxGainNode.connect(this.ctx.destination);
      
      this.updateVolumes();
    } catch (e) {
      console.warn('Web Audio API not supported', e);
    }
  }

  public updateSettings(newSettings: GameSettings) {
    this.settings = newSettings;
    this.updateVolumes();
    if (this.settings.soundEnabled && this.isBgmPlaying) {
      this.resumeBGM();
    } else if (!this.settings.soundEnabled) {
      this.suspendBGM();
    }
  }

  private updateVolumes() {
    if (!this.ctx) return;
    const masterEnabled = this.settings.soundEnabled ? 1 : 0;
    if (this.bgmGainNode) {
      this.bgmGainNode.gain.setValueAtTime(
        this.settings.musicVolume * 0.15 * masterEnabled, // Keep music subtle
        this.ctx.currentTime
      );
    }
    if (this.sfxGainNode) {
      this.sfxGainNode.gain.setValueAtTime(
        this.settings.sfxVolume * 0.3 * masterEnabled,
        this.ctx.currentTime
      );
    }
  }

  private resumeBGM() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  private suspendBGM() {
    // We don't fully suspend context because SFX might also use it, just set BGM gain to 0
    if (this.bgmGainNode) {
      this.bgmGainNode.gain.setValueAtTime(0, this.ctx ? this.ctx.currentTime : 0);
    }
  }

  public startBGM() {
    this.init();
    if (this.isBgmPlaying) return;
    this.isBgmPlaying = true;
    this.resumeBGM();
    this.updateVolumes();

    let step = 0;
    // Soothing retro arpeggio
    // Notes: C4, E4, G4, B4, A4, G4, F4, G4
    const scale = [261.63, 329.63, 392.00, 493.88, 440.00, 392.00, 349.23, 392.00];
    const bassScale = [130.81, 164.81, 196.00, 220.00];

    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || !this.settings.soundEnabled || this.ctx.state === 'suspended') return;

      const time = this.ctx.currentTime;
      const noteFreq = scale[step % scale.length];
      
      // Melody Oscillator (soft triangle wave)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(noteFreq, time);
      
      gain.gain.setValueAtTime(0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
      
      osc.connect(gain);
      if (this.bgmGainNode) gain.connect(this.bgmGainNode);
      
      osc.start(time);
      osc.stop(time + 0.4);

      // Bass note on every 4th step
      if (step % 4 === 0) {
        const bassFreq = bassScale[Math.floor(step / 4) % bassScale.length];
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();

        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(bassFreq, time);

        bassGain.gain.setValueAtTime(0.4, time);
        bassGain.gain.exponentialRampToValueAtTime(0.001, time + 0.7);

        bassOsc.connect(bassGain);
        if (this.bgmGainNode) bassGain.connect(this.bgmGainNode);

        bassOsc.start(time);
        bassOsc.stop(time + 0.8);
      }

      step++;
    }, 400);
  }

  public stopBGM() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.isBgmPlaying = false;
  }

  public playClick() {
    this.init();
    if (!this.ctx || !this.settings.soundEnabled || !this.sfxGainNode) return;
    
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, time);
    osc.frequency.exponentialRampToValueAtTime(300, time + 0.08);
    
    gain.gain.setValueAtTime(0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);
    
    osc.connect(gain);
    gain.connect(this.sfxGainNode);
    
    osc.start(time);
    osc.stop(time + 0.09);
  }

  public playAttack() {
    this.init();
    if (!this.ctx || !this.settings.soundEnabled || !this.sfxGainNode) return;

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(800, time + 0.12);

    gain.gain.setValueAtTime(0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxGainNode);

    osc.start(time);
    osc.stop(time + 0.16);
  }

  public playSkill() {
    this.init();
    if (!this.ctx || !this.settings.soundEnabled || !this.sfxGainNode) return;

    const time = this.ctx.currentTime;
    
    // Deep rumbling explosion + high charging laser synth
    const oscCharge = this.ctx.createOscillator();
    const oscBoom = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    oscCharge.type = 'sawtooth';
    oscCharge.frequency.setValueAtTime(100, time);
    oscCharge.frequency.exponentialRampToValueAtTime(1200, time + 0.4);

    oscBoom.type = 'sawtooth';
    oscBoom.frequency.setValueAtTime(60, time + 0.1);
    oscBoom.frequency.exponentialRampToValueAtTime(10, time + 0.6);

    gain.gain.setValueAtTime(0.1, time);
    gain.gain.linearRampToValueAtTime(0.6, time + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.7);

    oscCharge.connect(gain);
    oscBoom.connect(gain);
    gain.connect(this.sfxGainNode);

    oscCharge.start(time);
    oscCharge.stop(time + 0.4);

    oscBoom.start(time + 0.1);
    oscBoom.stop(time + 0.7);
  }

  public playHit() {
    this.init();
    if (!this.ctx || !this.settings.soundEnabled || !this.sfxGainNode) return;

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Noise/white noise simulation or rapid random pitch
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, time);
    osc.frequency.linearRampToValueAtTime(50, time + 0.15);

    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGainNode);

    osc.start(time);
    osc.stop(time + 0.2);
  }

  public playDance() {
    this.init();
    if (!this.ctx || !this.settings.soundEnabled || !this.sfxGainNode) return;

    // A cute upbeat dual-tone chime
    const time = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, time); // C5
    osc1.frequency.setValueAtTime(659.25, time + 0.1); // E5

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(783.99, time); // G5
    osc2.frequency.setValueAtTime(1046.50, time + 0.1); // C6

    gain.gain.setValueAtTime(0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGainNode);

    osc1.start(time);
    osc1.stop(time + 0.4);

    osc2.start(time);
    osc2.stop(time + 0.4);
  }
}

export const Sound = new SoundEngine();
