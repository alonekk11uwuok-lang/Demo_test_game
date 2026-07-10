/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import MainMenu from './components/MainMenu';
import GameCanvas from './components/GameCanvas';
import OptionsModal from './components/OptionsModal';
import VirtualControls from './components/VirtualControls';
import { GameSettings, PlayerStats } from './types';
import { Sound } from './audio';
import { Volume2, VolumeX, Settings, HelpCircle, X, Award } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(true);
  const [isGameEnding, setIsGameEnding] = useState(false);

  // Default Game Settings
  const [settings, setSettings] = useState<GameSettings>({
    musicVolume: 0.4,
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
  });

  // Default Player Stats
  const [stats, setStats] = useState<PlayerStats>({
    hp: 10,
    maxHp: 10,
    score: 0,
    kills: 0,
    level: 1,
  });

  // Communication vectors/tokens from UI controls to the Three.js render loop
  const [touchMoveVector, setTouchMoveVector] = useState({ x: 0, y: 0 });
  const [triggerAttackToken, setTriggerAttackToken] = useState(0);
  const [triggerSkillToken, setTriggerSkillToken] = useState(0);
  const [triggerDanceToken, setTriggerDanceToken] = useState(0);

  // Sync settings to sound engine on boot
  useEffect(() => {
    Sound.updateSettings(settings);
  }, []);

  const handleStartGame = () => {
    setIsPlaying(true);
    setIsGameEnding(false);
    Sound.startBGM(); // Safely trigger audio loop on user interaction
    
    // Reset player statistics upon fresh start
    setStats({
      hp: 10,
      maxHp: 10,
      score: 0,
      kills: 0,
      level: 1,
    });
  };

  const handleSaveSettings = (updated: GameSettings) => {
    setSettings(updated);
    Sound.updateSettings(updated);
  };

  const handleToggleSound = () => {
    const updated = {
      ...settings,
      soundEnabled: !settings.soundEnabled,
    };
    setSettings(updated);
    Sound.updateSettings(updated);
    Sound.playClick();
  };

  const formatKeyName = (code: string) => {
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Arrow')) return code.slice(5);
    return code;
  };

  return (
    <main className="relative h-screen w-screen bg-neutral-950 text-neutral-100 overflow-hidden select-none">
      <AnimatePresence mode="wait">
        {!isPlaying ? (
          /* Welcome Main Menu Start Screen */
          <motion.div
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10"
          >
            <MainMenu
              settings={settings}
              onPlay={handleStartGame}
              onOptionsOpen={() => setIsOptionsOpen(true)}
            />
          </motion.div>
        ) : (
          /* Active Gameplay Session */
          <motion.div
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 flex flex-col"
          >
            {/* The Core 3D Sandbox view */}
            <GameCanvas
              settings={settings}
              onBackToMenu={() => setIsPlaying(false)}
              onUpdateStats={setStats}
              stats={stats}
              touchMoveVector={touchMoveVector}
              triggerAttackToken={triggerAttackToken}
              triggerSkillToken={triggerSkillToken}
              triggerDanceToken={triggerDanceToken}
              onGameEnding={() => setIsGameEnding(true)}
            />

            {/* Mobile / Screen Touch Controller Overlay */}
            <VirtualControls
              onMove={setTouchMoveVector}
              onAttack={() => setTriggerAttackToken((prev) => prev + 1)}
              onSkill={() => setTriggerSkillToken((prev) => prev + 1)}
              onDance={() => setTriggerDanceToken((prev) => prev + 1)}
            />

            {/* Micro in-game quick utilities */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950/80 px-3 py-1.5 shadow-lg backdrop-blur-md">
              <button
                onClick={handleToggleSound}
                className="p-1 text-neutral-400 hover:text-white transition active:scale-95 cursor-pointer"
                title="Mute Sound"
              >
                {settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-neutral-500" />}
              </button>
              <div className="h-4 w-px bg-neutral-800" />
              <button
                onClick={() => {
                  Sound.playClick();
                  setIsOptionsOpen(true);
                }}
                className="p-1 text-neutral-400 hover:text-white transition active:scale-95 cursor-pointer"
                title="Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
              <div className="h-4 w-px bg-neutral-800" />
              <button
                onClick={() => {
                  Sound.playClick();
                  setShowTutorial(true);
                }}
                className="p-1 text-neutral-400 hover:text-white transition active:scale-95 cursor-pointer"
                title="How to play"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            </div>

            {/* Desktop On-Screen Tutorial Overlay */}
            <AnimatePresence>
              {showTutorial && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex max-w-sm w-full items-center justify-between gap-4 rounded-xl border border-indigo-900/30 bg-neutral-950/90 px-4 py-3 shadow-2xl backdrop-blur-md"
                >
                  <div className="space-y-0.5">
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                      Sandbox Controls Info
                    </h5>
                    <p className="text-[10px] text-neutral-400">
                      Move: <strong className="text-neutral-200">{settings.controlPreset === 'WASD' ? 'W/A/S/D' : 'Arrow Keys'}</strong> or <strong className="text-neutral-200">On-Screen Stick</strong>.
                      Strike: <strong className="text-neutral-200">{formatKeyName(settings.keyBindings.attack)}</strong>.
                      Burst: <strong className="text-neutral-200">{formatKeyName(settings.keyBindings.skill)}</strong>.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      Sound.playClick();
                      setShowTutorial(false);
                    }}
                    className="rounded-full p-1 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200 transition"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Options Overlaid Modal */}
      <OptionsModal
        isOpen={isOptionsOpen}
        onClose={() => setIsOptionsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* Victory/Ending Screen Overlay */}
      <AnimatePresence>
        {isGameEnding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-neutral-950/95 text-neutral-100 p-6 text-center"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.45, ease: "easeOut" }}
              className="max-w-md w-full border border-orange-500/25 bg-neutral-900/90 p-8 rounded-[32px] shadow-[0_0_50px_rgba(249,115,22,0.15)] backdrop-blur-md relative overflow-hidden"
            >
              {/* Animated glow effect */}
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-48 h-20 bg-orange-500/10 blur-2xl rounded-full" />

              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                className="mx-auto h-20 w-20 rounded-full border border-orange-500/30 flex items-center justify-center bg-orange-500/5 mb-6"
              >
                <Award className="h-10 w-10 text-orange-400" />
              </motion.div>

              <h2 className="text-2xl font-black tracking-widest uppercase bg-clip-text text-transparent bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500 font-mono">
                VICTORY ACHIEVED
              </h2>
              <p className="mt-2 text-xs text-orange-400 font-bold uppercase tracking-wider font-mono">
                Matrix Protocol Secured
              </p>

              <p className="mt-5 text-sm text-neutral-400 leading-relaxed">
                You successfully traversed the void, shattered the defenses of <strong>Lord Ragnarok</strong>, and escaped through the warp portal. The digital continuum has been restored!
              </p>

              <div className="my-6 rounded-2xl bg-black/55 p-5 border border-white/5 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-500">FINAL LEVEL</span>
                  <span className="text-sm font-black text-amber-400 font-mono">{stats.level}</span>
                </div>
                <div className="h-px bg-white/5" />
                <div className="flex justify-between items-center">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-500">TARGETS SHATTERED</span>
                  <span className="text-sm font-black text-white font-mono">{stats.kills}</span>
                </div>
                <div className="h-px bg-white/5" />
                <div className="flex justify-between items-center">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-500">FINAL SCORE</span>
                  <span className="text-base font-black text-orange-400 font-mono">{stats.score}</span>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  Sound.playClick();
                  setIsGameEnding(false);
                  setIsPlaying(false);
                }}
                className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-black py-3.5 text-xs font-black uppercase tracking-widest hover:brightness-110 transition duration-200 cursor-pointer shadow-lg shadow-orange-500/10"
              >
                RETURN TO GRID
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
