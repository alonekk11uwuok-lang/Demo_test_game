/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Play, Settings2, Github, Keyboard, Sparkles, Volume2 } from 'lucide-react';
import { GameSettings } from '../types';
import { Sound } from '../audio';

interface MainMenuProps {
  settings: GameSettings;
  onPlay: () => void;
  onOptionsOpen: () => void;
}

export default function MainMenu({ settings, onPlay, onOptionsOpen }: MainMenuProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Floating background particle simulation for a retro space environment
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Particles list
    const particlesCount = 75;
    const particles: Array<{
      x: number;
      y: number;
      size: number;
      speedX: number;
      speedY: number;
      color: string;
      alpha: number;
    }> = [];

    const colors = ['#F27D26', '#3b82f6', '#60a5fa', '#f59e0b', '#050505'];

    for (let i = 0; i < particlesCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 2 + 0.5,
        speedX: (Math.random() - 0.5) * 0.3,
        speedY: (Math.random() - 0.5) * 0.3 - 0.1, // Drifting upwards slightly
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: Math.random() * 0.5 + 0.3,
      });
    }

    const drawGrid = () => {
      if (!ctx) return;
      ctx.strokeStyle = 'rgba(242, 125, 38, 0.04)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    };

    const animate = () => {
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, width, height);

      drawGrid();

      // Draw and update particles
      particles.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();

        p.x += p.speedX;
        p.y += p.speedY;

        // Wrap around borders
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;
      });

      ctx.globalAlpha = 1.0;
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const handleButtonClick = (action: () => void) => {
    Sound.playClick();
    action();
  };

  const formatKeyName = (code: string) => {
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Arrow')) return code.slice(5);
    return code;
  };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#050505] font-sans">
      {/* Background Interactive Starfield */}
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Retro Vignette and Scanline Overlays */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0)_30%,rgba(0,0,0,0.9)_100%)]" />
      <div className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.35)_50%)] bg-[length:100%_4px]" />

      {/* Content Pane */}
      <div className="relative z-20 flex flex-col items-center justify-center h-full w-full max-w-4xl px-4 py-8">
        {/* Immersive Glass Card */}
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200 }}
          className="relative bg-white/[0.03] border border-white/10 rounded-[24px] p-8 md:p-10 w-full max-w-[420px] shadow-2xl backdrop-blur-md flex flex-col items-center gap-6"
        >
          {/* Logo with interactive float and aura */}
          <div className="relative flex items-center justify-center mb-2">
            <motion.div
              animate={{
                scale: [1, 1.1, 1],
                opacity: [0.3, 0.5, 0.3],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="absolute -inset-6 rounded-full bg-orange-500/20 blur-2xl"
            />
            
            <motion.img
              animate={{
                y: [0, -6, 0]
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: 'easeInOut'
              }}
              src="https://res.cloudinary.com/dsucg33fv/image/upload/v1782709347/logo_i8827v.png"
              alt="Game Logo"
              className="h-24 md:h-28 object-contain drop-shadow-[0_0_20px_rgba(242,125,38,0.4)]"
            />
          </div>

          {/* Subtitle */}
          <div className="text-center -mt-2">
            <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-orange-500">
              8-Directional RPG Mission
            </p>
          </div>

          {/* Start Mission Button */}
          <button
            onClick={() => handleButtonClick(onPlay)}
            className="w-full py-4 bg-white text-black font-bold rounded-xl text-lg hover:bg-orange-500 hover:text-white transition-colors duration-300 shadow-lg cursor-pointer transform active:scale-95 flex items-center justify-center gap-2"
          >
            <Play className="h-5 w-5 fill-current" />
            START MISSION
          </button>

          {/* Settings / Options Info */}
          <div className="w-full space-y-3">
            <p className="text-xs uppercase tracking-widest text-zinc-500 font-semibold mb-1">
              Settings & Config
            </p>
            
            <button
              onClick={() => handleButtonClick(onOptionsOpen)}
              className="w-full py-3 bg-zinc-800/40 hover:bg-zinc-700/50 border border-zinc-700/60 rounded-lg text-sm flex justify-between px-4 items-center transition cursor-pointer"
            >
              <span className="text-zinc-300 font-medium">Controls</span>
              <span className="text-orange-400 font-mono text-xs uppercase bg-orange-950/30 px-2 py-0.5 rounded border border-orange-900/30">
                {settings.controlPreset} ({formatKeyName(settings.keyBindings.attack)}/{formatKeyName(settings.keyBindings.skill)})
              </span>
            </button>

            <button
              onClick={() => handleButtonClick(onOptionsOpen)}
              className="w-full py-3 bg-zinc-800/40 hover:bg-zinc-700/50 border border-zinc-700/60 rounded-lg text-sm flex justify-between px-4 items-center transition cursor-pointer"
            >
              <span className="text-zinc-300 font-medium">Audio Status</span>
              <span className="text-zinc-400 font-mono text-xs">
                {settings.soundEnabled ? `${Math.round(settings.musicVolume * 100)}% Volume` : 'Muted'}
              </span>
            </button>
          </div>

          {/* Stable Tag info */}
          <p className="text-[10px] text-zinc-600 tracking-tighter uppercase font-mono mt-2">
            v1.0.4-STABLE // SYSTEM READY
          </p>
        </motion.div>
      </div>
    </div>
  );
}
