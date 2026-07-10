/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Sword, Flame, Music, Zap } from 'lucide-react';
import { Sound } from '../audio';

interface VirtualControlsProps {
  onMove: (vector: { x: number; y: number }) => void;
  onAttack: () => void;
  onSkill: () => void;
  onDance: () => void;
}

export default function VirtualControls({ onMove, onAttack, onSkill, onDance }: VirtualControlsProps) {
  const [joystickActive, setJoystickActive] = useState(false);
  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const joystickContainerRef = useRef<HTMLDivElement | null>(null);
  const touchIdRef = useRef<number | null>(null);

  const maxDragRadius = 45; // Pixels

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current !== null) return; // Only track one touch for the joystick

    const touch = e.changedTouches[0];
    touchIdRef.current = touch.identifier;

    const rect = joystickContainerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    setJoystickActive(true);
    updateJoystickPos(touch.clientX, touch.clientY, centerX, centerY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current === null) return;

    let touch: Touch | null = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === touchIdRef.current) {
        touch = e.touches[i];
        break;
      }
    }

    if (!touch) return;

    const rect = joystickContainerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    updateJoystickPos(touch.clientX, touch.clientY, centerX, centerY);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current === null) return;

    // Verify if our tracked touch ended
    let touchEnded = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touchIdRef.current) {
        touchEnded = true;
        break;
      }
    }

    if (touchEnded) {
      touchIdRef.current = null;
      setJoystickActive(false);
      setDragOffset({ x: 0, y: 0 });
      onMove({ x: 0, y: 0 });
    }
  };

  const updateJoystickPos = (clientX: number, clientY: number, centerX: number, centerY: number) => {
    let dx = clientX - centerX;
    let dy = clientY - centerY;

    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > maxDragRadius) {
      dx = (dx / distance) * maxDragRadius;
      dy = (dy / distance) * maxDragRadius;
    }

    setDragOffset({ x: dx, y: dy });

    // Normalize movement vector: x in [-1, 1], y in [-1, 1] (inverted Y for standard 3D cartesian coordinates)
    const normalizedX = dx / maxDragRadius;
    const normalizedY = -dy / maxDragRadius; // Drag down corresponds to moving back (negative Z)

    onMove({ x: normalizedX, y: normalizedY });
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-30 select-none">
      {/* Joystick Area (Left Bottom) */}
      <div className="absolute bottom-10 left-10 pointer-events-auto flex items-center justify-center">
        <div
          ref={joystickContainerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative h-28 w-28 rounded-full border border-orange-500/30 bg-[#050505]/80 shadow-inner backdrop-blur-md flex items-center justify-center active:scale-105 transition-transform"
        >
          {/* Inner stick housing */}
          <div className="h-16 w-16 rounded-full border border-neutral-800/20 bg-neutral-900/10" />

          {/* Draggable Stick */}
          <div
            className={`absolute h-14 w-14 rounded-full flex items-center justify-center shadow-xl transition-all duration-75 ${
              joystickActive
                ? 'bg-orange-500 border-orange-400 scale-95 shadow-orange-500/20'
                : 'bg-neutral-800 border-neutral-700 shadow-black'
            } border-2`}
            style={{
              transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
            }}
          >
            {/* Joystick center decoration */}
            <Zap className={`h-4 w-4 ${joystickActive ? 'text-white' : 'text-neutral-400'}`} />
          </div>
        </div>
      </div>

      {/* Actions Button Panel (Right Bottom) */}
      <div className="absolute bottom-10 right-10 pointer-events-auto flex items-end gap-6">
        {/* Dance Button */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              Sound.playClick();
              onDance();
            }}
            onClick={() => onDance()}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800/40 hover:bg-zinc-700/60 active:scale-90 text-emerald-400 shadow-md backdrop-blur-md outline-none cursor-pointer transition-all"
            title="Dance Animation (Y)"
          >
            <Music className="h-4 w-4 text-emerald-400" />
          </button>
          <span className="text-[9px] font-bold tracking-widest text-zinc-500 uppercase">DANCE</span>
        </div>

        {/* Attack (P) Button */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              onAttack();
            }}
            onClick={() => onAttack()}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-600/20 border-2 border-orange-500 text-white font-extrabold text-xl shadow-[0_0_20px_rgba(242,125,38,0.4)] active:scale-90 outline-none cursor-pointer transition-all duration-150"
            title="Attack (P)"
          >
            P
          </button>
          <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">ATTACK</span>
        </div>

        {/* Skill (O) Button */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              onSkill();
            }}
            onClick={() => onSkill()}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600/20 border-2 border-blue-400 text-white font-extrabold text-xl shadow-[0_0_20px_rgba(96,165,250,0.4)] active:scale-90 outline-none cursor-pointer transition-all duration-150"
            title="Skill (O)"
          >
            O
          </button>
          <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">SKILL</span>
        </div>
      </div>
    </div>
  );
}
