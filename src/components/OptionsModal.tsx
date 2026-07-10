/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, VolumeX, Keyboard, Gamepad2, X, RotateCcw } from 'lucide-react';
import { GameSettings } from '../types';
import { Sound } from '../audio';

interface OptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onSave: (settings: GameSettings) => void;
}

export default function OptionsModal({ isOpen, onClose, settings, onSave }: OptionsModalProps) {
  const [localSettings, setLocalSettings] = useState<GameSettings>({ ...settings });
  const [rebindingKey, setRebindingKey] = useState<keyof GameSettings['keyBindings'] | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLocalSettings({ ...settings });
      setRebindingKey(null);
    }
  }, [isOpen, settings]);

  const handleVolumeChange = (type: 'music' | 'sfx', val: number) => {
    const updated = {
      ...localSettings,
      [type === 'music' ? 'musicVolume' : 'sfxVolume']: val,
    };
    setLocalSettings(updated);
    Sound.updateSettings(updated);
    if (type === 'sfx') {
      Sound.playClick();
    }
  };

  const handleToggleSound = () => {
    const updated = {
      ...localSettings,
      soundEnabled: !localSettings.soundEnabled,
    };
    setLocalSettings(updated);
    Sound.updateSettings(updated);
    if (updated.soundEnabled) {
      Sound.playClick();
    }
  };

  const handlePresetChange = (preset: 'WASD' | 'Arrows') => {
    const keyBindings = preset === 'WASD' 
      ? {
          up: 'KeyW',
          down: 'KeyS',
          left: 'KeyA',
          right: 'KeyD',
          attack: 'KeyP',
          skill: 'KeyO',
          dance: 'KeyY',
        }
      : {
          up: 'ArrowUp',
          down: 'ArrowDown',
          left: 'ArrowLeft',
          right: 'ArrowRight',
          attack: 'KeyP',
          skill: 'KeyO',
          dance: 'KeyY',
        };

    const updated: GameSettings = {
      ...localSettings,
      controlPreset: preset,
      keyBindings,
    };
    setLocalSettings(updated);
    Sound.updateSettings(updated);
    Sound.playClick();
  };

  const handleRebindStart = (action: keyof GameSettings['keyBindings']) => {
    setRebindingKey(action);
    Sound.playClick();
  };

  useEffect(() => {
    if (!rebindingKey) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const code = e.code;
      
      const updatedBindings = {
        ...localSettings.keyBindings,
        [rebindingKey]: code,
      };

      const updated: GameSettings = {
        ...localSettings,
        controlPreset: 'Custom',
        keyBindings: updatedBindings,
      };

      setLocalSettings(updated);
      Sound.updateSettings(updated);
      setRebindingKey(null);
      Sound.playDance(); // celebratory chime
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rebindingKey, localSettings]);

  const handleReset = () => {
    const defaultSettings: GameSettings = {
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
    setLocalSettings(defaultSettings);
    Sound.updateSettings(defaultSettings);
    Sound.playClick();
  };

  const handleSaveAndClose = () => {
    onSave(localSettings);
    Sound.playClick();
    onClose();
  };

  const formatKeyName = (code: string) => {
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Arrow')) return code.slice(5);
    if (code === 'Space') return 'Spacebar';
    return code;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-neutral-950/80 backdrop-blur-sm"
            onClick={handleSaveAndClose}
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-white/10 bg-[#050505] text-neutral-100 shadow-2xl backdrop-blur-md"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-orange-500" />
                <h3 className="text-lg font-bold tracking-wider uppercase text-neutral-100">
                  Mission Parameters
                </h3>
              </div>
              <button
                onClick={handleSaveAndClose}
                className="rounded-full p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-neutral-100 active:scale-95 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="max-h-[65vh] overflow-y-auto p-6 space-y-6">
              {/* Audio Settings */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold tracking-widest uppercase text-zinc-500 flex items-center gap-2">
                    {localSettings.soundEnabled ? <Volume2 className="h-4 w-4 text-orange-400" /> : <VolumeX className="h-4 w-4 text-neutral-500" />}
                    Audio Configuration
                  </h4>
                  <button
                    onClick={handleToggleSound}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 outline-none cursor-pointer ${
                      localSettings.soundEnabled ? 'bg-orange-500' : 'bg-zinc-800'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                        localSettings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {localSettings.soundEnabled && (
                  <div className="space-y-4 rounded-xl border border-white/5 bg-white/[0.02] p-4">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-neutral-300">
                        <span>Background Music</span>
                        <span className="font-mono text-orange-400">{Math.round(localSettings.musicVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.musicVolume}
                        onChange={(e) => handleVolumeChange('music', parseFloat(e.target.value))}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-orange-500 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-neutral-300">
                        <span>Sound Effects</span>
                        <span className="font-mono text-orange-400">{Math.round(localSettings.sfxVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.sfxVolume}
                        onChange={(e) => handleVolumeChange('sfx', parseFloat(e.target.value))}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Controls Settings */}
              <div className="space-y-4">
                <h4 className="text-xs font-semibold tracking-widest uppercase text-zinc-500 flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-orange-400" />
                  Tactical Input Presets
                </h4>

                {/* Preset Selector */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handlePresetChange('WASD')}
                    className={`flex items-center justify-center rounded-lg border py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                      localSettings.controlPreset === 'WASD'
                        ? 'border-orange-500 bg-orange-500/10 text-orange-400'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05]'
                    }`}
                  >
                    WASD Preset
                  </button>
                  <button
                    onClick={() => handlePresetChange('Arrows')}
                    className={`flex items-center justify-center rounded-lg border py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                      localSettings.controlPreset === 'Arrows'
                        ? 'border-orange-500 bg-orange-500/10 text-orange-400'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05]'
                    }`}
                  >
                    Arrows Preset
                  </button>
                </div>

                {/* Rebinding table */}
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-3">
                  <div className="flex justify-between text-xs font-semibold text-zinc-500 border-b border-white/10 pb-2">
                    <span>ACTION</span>
                    <span>CURRENT BIND</span>
                  </div>

                  {(Object.keys(localSettings.keyBindings) as Array<keyof GameSettings['keyBindings']>).map((action) => {
                    const isRebinding = rebindingKey === action;
                    return (
                      <div key={action} className="flex items-center justify-between text-sm py-1">
                        <span className="capitalize text-neutral-300 font-medium">
                          {action}
                        </span>
                        <button
                          onClick={() => handleRebindStart(action)}
                          className={`min-w-24 px-3 py-1.5 text-xs font-mono rounded border text-center transition cursor-pointer ${
                            isRebinding
                              ? 'animate-pulse bg-orange-500/20 border-orange-500 text-orange-300'
                              : 'bg-zinc-900 border-white/10 text-orange-400 hover:bg-white/[0.05]'
                          }`}
                        >
                          {isRebinding ? 'REBINDING...' : formatKeyName(localSettings.keyBindings[action])}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-white/10 px-6 py-5 bg-black/40">
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs text-neutral-400 transition hover:text-neutral-200 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              <button
                onClick={handleSaveAndClose}
                className="rounded-xl bg-white text-black font-bold uppercase tracking-wider text-xs px-6 py-3 hover:bg-orange-500 hover:text-white transition duration-300 active:scale-95 cursor-pointer shadow-md"
              >
                APPLY & SAVE
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
