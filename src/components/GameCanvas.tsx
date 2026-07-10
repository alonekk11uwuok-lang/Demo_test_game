/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameSettings, PlayerStats, PlayerState } from '../types';
import { Sound } from '../audio';
import { ArrowLeft, RefreshCw, Award, Heart, ShieldAlert } from 'lucide-react';

interface GameCanvasProps {
  settings: GameSettings;
  onBackToMenu: () => void;
  onUpdateStats: (stats: PlayerStats) => void;
  stats: PlayerStats;
  touchMoveVector: { x: number; y: number };
  triggerAttackToken: number;
  triggerSkillToken: number;
  triggerDanceToken: number;
  onGameEnding?: () => void;
}

export default function GameCanvas({
  settings,
  onBackToMenu,
  onUpdateStats,
  stats,
  touchMoveVector,
  triggerAttackToken,
  triggerSkillToken,
  triggerDanceToken,
  onGameEnding,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [bossInfo, setBossInfo] = useState<{ hp: number; maxHp: number } | null>(null);

  // Keep references to trigger game-loop updates on prop changes
  const touchVectorRef = useRef({ x: 0, y: 0 });
  const triggerAttackRef = useRef(0);
  const triggerSkillRef = useRef(0);
  const triggerDanceRef = useRef(0);

  useEffect(() => {
    touchVectorRef.current = touchMoveVector;
  }, [touchMoveVector]);

  useEffect(() => {
    if (triggerAttackToken > 0) {
      triggerAttackRef.current = triggerAttackToken;
    }
  }, [triggerAttackToken]);

  useEffect(() => {
    if (triggerSkillToken > 0) {
      triggerSkillRef.current = triggerSkillToken;
    }
  }, [triggerSkillToken]);

  useEffect(() => {
    if (triggerDanceToken > 0) {
      triggerDanceRef.current = triggerDanceToken;
    }
  }, [triggerDanceToken]);

  useEffect(() => {
    if (!mountRef.current) return;

    // --- GAME INITIALIZATION ---
    const container = mountRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Create Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050505');
    // Atmospheric fog for depth
    scene.fog = new THREE.FogExp2('#050505', 0.035);

    // Create Camera
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    // Classical isometric-RPG viewing angle
    camera.position.set(0, 11, 13);
    camera.lookAt(0, 0, 0);

    // Create Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Light Setup
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight('#F27D26', 1.2);
    dirLight.position.set(10, 20, 15);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Warm point light following the player
    const playerLight = new THREE.PointLight('#f59e0b', 2.5, 12);
    playerLight.position.set(0, 1.5, 0);
    scene.add(playerLight);

    // --- TEXTURES LOADING ---
    const textureLoader = new THREE.TextureLoader();
    let playerTexture: THREE.Texture | null = null;
    let groundTexture: THREE.Texture | null = null;
    let bossTexture: THREE.Texture | null = null;
    let bossLoaded = false;

    const onLoadError = (err: any) => {
      console.error('Error loading textures', err);
      setLoadingError('Failed to load asset textures. Check network connectivity.');
      setLoading(false);
    };

    // Load Ground Plane Texture
    groundTexture = textureLoader.load(
      'https://res.cloudinary.com/dsucg33fv/image/upload/v1782439980/ground_d1kjrx.png',
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        // Make tiling "เล็กหน่อย" / tiled small as requested
        texture.repeat.set(16, 16);
        texture.minFilter = THREE.NearestFilter;
        texture.magFilter = THREE.NearestFilter;
      },
      undefined,
      onLoadError
    );

    // Load Player Sprite Sheet Texture
    playerTexture = textureLoader.load(
      'https://raw.githubusercontent.com/banyapon/banyapon.github.io/refs/heads/main/studio/images/player.png',
      (texture) => {
        // Set nearest filters for retro crisp pixel aesthetics
        texture.minFilter = THREE.NearestFilter;
        texture.magFilter = THREE.NearestFilter;
        
        // Load Boss Sprite Sheet Texture
        bossTexture = textureLoader.load(
          'https://res.cloudinary.com/dsucg33fv/image/upload/v1782709455/boss_e8jti1.png',
          (bTex) => {
            bTex.minFilter = THREE.NearestFilter;
            bTex.magFilter = THREE.NearestFilter;
            bTex.repeat.set(0.25, 0.5); // 4 frames, 2 rows
            bossLoaded = true;
            setLoading(false);
          },
          undefined,
          (err) => {
            console.error('Error loading boss texture', err);
            // Non-blocking fallback
            bossLoaded = false;
            setLoading(false);
          }
        );
      },
      undefined,
      onLoadError
    );

    // --- GROUND SETUP (Size 50) ---
    const groundGeo = new THREE.PlaneGeometry(50, 50);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTexture,
      roughness: 0.8,
      metalness: 0.1,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Faint outer boundaries for safety
    const fenceGeo = new THREE.BoxGeometry(50, 0.5, 0.5);
    const fenceMat = new THREE.MeshBasicMaterial({ color: '#2a1b4e', transparent: true, opacity: 0.4 });
    
    const fenceN = new THREE.Mesh(fenceGeo, fenceMat);
    fenceN.position.set(0, 0.25, -25);
    scene.add(fenceN);

    const fenceS = new THREE.Mesh(fenceGeo, fenceMat);
    fenceS.position.set(0, 0.25, 25);
    scene.add(fenceS);

    const fenceW = new THREE.Mesh(fenceGeo, fenceMat);
    fenceW.rotation.y = Math.PI / 2;
    fenceW.position.set(-25, 0.25, 0);
    scene.add(fenceW);

    const fenceE = new THREE.Mesh(fenceGeo, fenceMat);
    fenceE.rotation.y = Math.PI / 2;
    fenceE.position.set(25, 0.25, 0);
    scene.add(fenceE);

    // --- SCATTERED DECORATIONS (Retro Environment) ---
    const props: THREE.Object3D[] = [];
    const propColors = ['#4f46e5', '#818cf8', '#ec4899', '#10b981', '#f59e0b'];

    for (let i = 0; i < 35; i++) {
      const px = (Math.random() - 0.5) * 44;
      const pz = (Math.random() - 0.5) * 44;

      // Keep center spawning grounds clear
      if (Math.sqrt(px * px + pz * pz) < 6) continue;

      const type = Math.random();
      if (type < 0.4) {
        // Retro low-poly Tree
        const treeGroup = new THREE.Group();
        
        const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 1.2, 5);
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#3d2314', roughness: 0.9 });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 0.6;
        trunk.castShadow = true;
        treeGroup.add(trunk);

        const leavesGeo = new THREE.ConeGeometry(0.9, 2.0, 5);
        const leavesMat = new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.8 });
        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.y = 1.9;
        leaves.castShadow = true;
        treeGroup.add(leaves);

        treeGroup.position.set(px, 0, pz);
        scene.add(treeGroup);
        props.push(trunk); // use trunk for collision boundary
      } else if (type < 0.7) {
        // Glowing Crystal Prism
        const crystalGeo = new THREE.ConeGeometry(0.35, 1.4, 4);
        const crystalMat = new THREE.MeshStandardMaterial({
          color: propColors[Math.floor(Math.random() * propColors.length)],
          emissive: '#111827',
          roughness: 0.2,
          metalness: 0.9,
          transparent: true,
          opacity: 0.9
        });
        const crystal = new THREE.Mesh(crystalGeo, crystalMat);
        crystal.position.set(px, 0.7, pz);
        crystal.castShadow = true;
        scene.add(crystal);
        props.push(crystal);
      } else {
        // Ancient Ruins Box
        const boxGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
        const boxMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.9 });
        const box = new THREE.Mesh(boxGeo, boxMat);
        box.position.set(px, 0.4, pz);
        box.rotation.y = Math.random() * Math.PI;
        box.castShadow = true;
        scene.add(box);
        props.push(box);
      }
    }

    // --- PLAYER SPRITE SETUP ---
    // Single texture shared across frames by modifying offsets
    const playerGeo = new THREE.PlaneGeometry(2.4, 2.4);
    const playerMat = new THREE.MeshBasicMaterial({
      map: playerTexture,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false, // Prevents transparent clipping boxes
    });

    // We set starting frame properties
    if (playerTexture) {
      playerTexture.repeat.set(0.25, 0.25);
    }

    const playerMesh = new THREE.Mesh(playerGeo, playerMat);
    playerMesh.position.set(0, 1.15, 0);
    playerMesh.castShadow = true;
    scene.add(playerMesh);

    // --- ENEMIES (Cute target slimes) ---
    interface Enemy {
      mesh: THREE.Mesh;
      hp: number;
      maxHp: number;
      vx: number;
      vz: number;
      facing: number;
      pulseTimer: number;
      flashTimer: number;
    }

    const enemies: Enemy[] = [];
    const enemyGeo = new THREE.BoxGeometry(0.9, 0.7, 0.9);
    const enemyColors = ['#f43f5e', '#ec4899', '#a855f7', '#3b82f6'];

    const spawnEnemy = (x: number, z: number) => {
      const color = enemyColors[Math.floor(Math.random() * enemyColors.length)];
      const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.3,
        metalness: 0.1,
      });
      const mesh = new THREE.Mesh(enemyGeo, mat);
      mesh.position.set(x, 0.35, z);
      mesh.castShadow = true;
      scene.add(mesh);

      enemies.push({
        mesh,
        hp: 3,
        maxHp: 3,
        vx: (Math.random() - 0.5) * 1.5,
        vz: (Math.random() - 0.5) * 1.5,
        facing: Math.random() * Math.PI * 2,
        pulseTimer: Math.random() * 10,
        flashTimer: 0,
      });
    };

    // Spawn 6 initial slimes
    for (let i = 0; i < 6; i++) {
      spawnEnemy((Math.random() - 0.5) * 36, (Math.random() - 0.5) * 36);
    }

    // --- BOSS & WARP PORTAL SYSTEM ---
    interface Boss {
      mesh: THREE.Mesh;
      active: boolean;
      hp: number;
      maxHp: number;
      state: 'idle' | 'lunge_prep' | 'lunge' | 'tell' | 'fire';
      stateTimer: number;
      velocity: THREE.Vector3;
      pulseTimer: number;
      facing: number;
      flashTimer: number;
      isFlippedX: boolean;
      scaleFactor: number;
    }

    interface Fireball {
      mesh: THREE.Mesh;
      warningMesh: THREE.Group;
      targetX: number;
      targetZ: number;
      posY: number;
      speedY: number;
      totalTime: number;
      elapsedTime: number;
    }

    interface WarpGate {
      mesh: THREE.Group;
      ringMesh: THREE.Mesh;
      active: boolean;
      pulseTimer: number;
    }

    let boss: Boss | null = null;
    let bossSpawned = false;
    const fireballs: Fireball[] = [];
    let warpGate: WarpGate | null = null;
    let warpGateSpawned = false;

    const spawnBoss = () => {
      if (!bossTexture) return;

      const bossGeo = new THREE.PlaneGeometry(3.5, 3.5);
      const bossMat = new THREE.MeshBasicMaterial({
        map: bossTexture,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const bossMesh = new THREE.Mesh(bossGeo, bossMat);
      bossMesh.position.set(0, 1.85, -15);
      bossMesh.castShadow = true;
      scene.add(bossMesh);

      // Boss orange point light
      const bossLight = new THREE.PointLight('#f59e0b', 3.5, 15);
      bossLight.position.set(0, 2, 0);
      bossMesh.add(bossLight);

      boss = {
        mesh: bossMesh,
        active: true,
        hp: 40,
        maxHp: 40,
        state: 'idle',
        stateTimer: 2.0,
        velocity: new THREE.Vector3(0, 0, 0),
        pulseTimer: 0,
        facing: Math.PI,
        flashTimer: 0,
        isFlippedX: false,
        scaleFactor: 1.0,
      };

      bossSpawned = true;
      setBossInfo({ hp: 40, maxHp: 40 });

      // Spawning burst particles
      for (let i = 0; i < 50; i++) {
        const angle = (i / 50) * Math.PI * 2;
        const speed = 7.5;
        const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
        const pMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.copy(bossMesh.position);
        scene.add(pMesh);

        skillParticles.push({
          mesh: pMesh,
          vx: Math.cos(angle) * speed,
          vy: Math.random() * 6 + 3,
          vz: Math.sin(angle) * speed,
          life: 0.9,
          maxLife: 0.9,
        });
      }

      Sound.playSkill();
    };

    const shootBossFireballs = () => {
      const targets = [
        new THREE.Vector3(playerMesh.position.x, 0, playerMesh.position.z),
        new THREE.Vector3(playerMesh.position.x + (Math.random() - 0.5) * 6, 0, playerMesh.position.z + (Math.random() - 0.5) * 6),
        new THREE.Vector3(playerMesh.position.x + (Math.random() - 0.5) * 6, 0, playerMesh.position.z + (Math.random() - 0.5) * 6)
      ];

      targets.forEach((targetPos) => {
        const tx = Math.max(-24.0, Math.min(24.0, targetPos.x));
        const tz = Math.max(-24.0, Math.min(24.0, targetPos.z));

        // Ring warning
        const wGeo = new THREE.RingGeometry(1.2, 1.4, 24);
        const wMat = new THREE.MeshBasicMaterial({
          color: '#f97316',
          transparent: true,
          opacity: 0.4,
          side: THREE.DoubleSide
        });
        const wMesh = new THREE.Mesh(wGeo, wMat);
        wMesh.rotation.x = -Math.PI / 2;
        wMesh.position.set(tx, 0.02, tz);

        // Fill warning circle
        const fillGeo = new THREE.CircleGeometry(1.2, 24);
        const fillMat = new THREE.MeshBasicMaterial({
          color: '#ef4444',
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide
        });
        const fillMesh = new THREE.Mesh(fillGeo, fillMat);
        fillMesh.rotation.x = -Math.PI / 2;
        fillMesh.position.set(tx, 0.01, tz);

        const warningGroup = new THREE.Group();
        warningGroup.add(wMesh);
        warningGroup.add(fillMesh);
        scene.add(warningGroup);

        // Falling Fireball sphere
        const fGeo = new THREE.SphereGeometry(0.48, 12, 12);
        const fMat = new THREE.MeshBasicMaterial({ color: '#f97316' });
        const fMesh = new THREE.Mesh(fGeo, fMat);
        fMesh.position.set(tx, 16.0, tz);
        scene.add(fMesh);

        const fLight = new THREE.PointLight('#f97316', 2.2, 6);
        fMesh.add(fLight);

        fireballs.push({
          mesh: fMesh,
          warningMesh: warningGroup,
          targetX: tx,
          targetZ: tz,
          posY: 16.0,
          speedY: 7.2, // ~2.2s flight
          totalTime: 2.2,
          elapsedTime: 0
        });
      });

      Sound.playSkill();
    };

    const spawnWarpGate = (x: number, z: number) => {
      const gateGroup = new THREE.Group();

      const columnGeo = new THREE.CylinderGeometry(1.2, 1.2, 5.0, 16, 1, true);
      const columnMat = new THREE.MeshBasicMaterial({
        color: '#3b82f6',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide
      });
      const columnMesh = new THREE.Mesh(columnGeo, columnMat);
      columnMesh.position.y = 2.5;
      gateGroup.add(columnMesh);

      const rGeo = new THREE.RingGeometry(1.1, 1.3, 32);
      const rMat = new THREE.MeshBasicMaterial({
        color: '#60a5fa',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.y = 0.05;
      gateGroup.add(rMesh);

      gateGroup.position.set(x, 0, z);
      scene.add(gateGroup);

      const gateLight = new THREE.PointLight('#3b82f6', 4.0, 10);
      gateLight.position.set(0, 2.0, 0);
      gateGroup.add(gateLight);

      warpGate = {
        mesh: gateGroup,
        ringMesh: rMesh,
        active: true,
        pulseTimer: 0
      };

      warpGateSpawned = true;
    };

    // --- ABILITIES & FX SETUP ---
    // 1. Attack Hitbox Visualiser
    const hitBoxGeo = new THREE.BoxGeometry(3.0, 0.2, 1.8);
    const hitBoxMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0, // initially invisible
      wireframe: false,
    });
    const hitBoxMesh = new THREE.Mesh(hitBoxGeo, hitBoxMat);
    scene.add(hitBoxMesh);

    // Glowing crescent slash particle mesh
    const slashGeo = new THREE.RingGeometry(0.8, 1.4, 16, 1, 0, Math.PI);
    const slashMat = new THREE.MeshBasicMaterial({
      color: '#F27D26',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    slashMesh.rotation.x = -Math.PI / 2;
    scene.add(slashMesh);

    // 2. Ultimate Burst Skill Ring (Expanding circle)
    const ringGeo = new THREE.RingGeometry(0.1, 0.3, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#3b82f6',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.05;
    scene.add(ringMesh);

    // Ultimate particle spheres
    const particlesGroup = new THREE.Group();
    scene.add(particlesGroup);

    interface SkillParticle {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      life: number;
      maxLife: number;
    }
    let skillParticles: SkillParticle[] = [];

    // --- CONTROLS IMPLEMENTATION ---
    const keysPressed: { [key: string]: boolean } = {};

    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed[e.code] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // --- DYNAMIC LOGIC VARIABLES ---
    let playerState = PlayerState.IDLE;
    let playerDirection = new THREE.Vector2(0, 1); // looking forward
    let isFlippedX = false;
    let animationTimer = 0;
    const animationSpeed = 8; // FPS

    let stateTimer = 0; // lock animation state during attack/dance
    const playerSpeed = 5.5; // units/sec

    let lastAttackToken = 0;
    let lastSkillToken = 0;
    let lastDanceToken = 0;

    let hitBoxActiveTimer = 0;
    let slashActiveTimer = 0;
    let ringActiveTimer = 0;
    let ringRadius = 0.5;

    let spawnTimer = 1.0 + Math.random() * 2.0;

    let statsRef = { ...stats };

    const damageEnemy = (enemy: Enemy, dmg: number, pushbackDir: THREE.Vector3) => {
      enemy.hp -= dmg;
      enemy.flashTimer = 0.25; // Flash duration
      enemy.mesh.position.add(pushbackDir.clone().multiplyScalar(1.2)); // Push back
      Sound.playHit();

      // Sparkle hit particles
      for (let i = 0; i < 8; i++) {
        const pGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
        const pMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.copy(enemy.mesh.position);
        
        scene.add(pMesh);
        skillParticles.push({
          mesh: pMesh,
          vx: (Math.random() - 0.5) * 6,
          vy: Math.random() * 4 + 2,
          vz: (Math.random() - 0.5) * 6,
          life: 0.4,
          maxLife: 0.4,
        });
      }

      if (enemy.hp <= 0) {
        // Defeated! Ring explosion of green/blue sparks
        for (let i = 0; i < 15; i++) {
          const pGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
          const pMat = new THREE.MeshBasicMaterial({ color: '#a855f7' });
          const pMesh = new THREE.Mesh(pGeo, pMat);
          pMesh.position.copy(enemy.mesh.position);
          scene.add(pMesh);
          skillParticles.push({
            mesh: pMesh,
            vx: Math.cos((i / 15) * Math.PI * 2) * 5,
            vy: Math.random() * 5 + 1,
            vz: Math.sin((i / 15) * Math.PI * 2) * 5,
            life: 0.6,
            maxLife: 0.6,
          });
        }

        // respawn enemy elsewhere
        enemy.mesh.position.set((Math.random() - 0.5) * 40, 0.35, (Math.random() - 0.5) * 40);
        enemy.hp = enemy.maxHp;

        // Update scoreboard
        statsRef.kills += 1;
        statsRef.score += 150;
        if (statsRef.kills % 5 === 0) {
          statsRef.level += 1;
          statsRef.maxHp += 10;
          statsRef.hp = statsRef.maxHp;
        }
        onUpdateStats({ ...statsRef });
      }
    };

    const damageBoss = (dmg: number) => {
      if (!boss || !boss.active) return;
      boss.hp -= dmg;
      boss.flashTimer = 0.25;
      Sound.playHit();

      // Sparkle hit particles
      for (let i = 0; i < 8; i++) {
        const pGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        const pMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.copy(boss.mesh.position).add(new THREE.Vector3(
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5
        ));
        
        scene.add(pMesh);
        skillParticles.push({
          mesh: pMesh,
          vx: (Math.random() - 0.5) * 6,
          vy: Math.random() * 4 + 2,
          vz: (Math.random() - 0.5) * 6,
          life: 0.5,
          maxLife: 0.5,
        });
      }

      setBossInfo({ hp: Math.max(0, boss.hp), maxHp: boss.maxHp });

      if (boss.hp <= 0) {
        boss.active = false;
        setBossInfo(null);

        // Big gold/orange explosion
        for (let i = 0; i < 40; i++) {
          const angle = (i / 40) * Math.PI * 2;
          const speed = 7.0;
          const pGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
          const pMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
          const pMesh = new THREE.Mesh(pGeo, pMat);
          pMesh.position.copy(boss.mesh.position);
          scene.add(pMesh);
          skillParticles.push({
            mesh: pMesh,
            vx: Math.cos(angle) * speed,
            vy: Math.random() * 7 + 2,
            vz: Math.sin(angle) * speed,
            life: 1.0,
            maxLife: 1.0
          });
        }

        // Clean up boss mesh
        scene.remove(boss.mesh);

        // Update stats
        statsRef.score += 5000;
        onUpdateStats({ ...statsRef });

        // Spawn Warp Gate
        spawnWarpGate(boss.mesh.position.x, boss.mesh.position.z);
      }
    };

    // Trigger skills or attacks
    const performAttack = () => {
      if (playerState === PlayerState.ATTACK) return;
      playerState = PlayerState.ATTACK;
      stateTimer = 0.22; // Quick swing
      Sound.playAttack();

      // Determine attack forward vector
      const forwardVec = new THREE.Vector3(playerDirection.x, 0, playerDirection.y).normalize();
      
      // Position slash effect
      slashMesh.position.copy(playerMesh.position).add(forwardVec.clone().multiplyScalar(1.4));
      slashMesh.position.y = 0.6;
      slashMesh.rotation.z = Math.atan2(forwardVec.x, -forwardVec.z);
      slashActiveTimer = 0.18;
      slashMat.opacity = 0.9;
      slashMesh.scale.set(1, 1, 1);

      // Position red hitbox helper
      hitBoxMesh.position.copy(playerMesh.position).add(forwardVec.clone().multiplyScalar(1.5));
      hitBoxMesh.position.y = 0.4;
      hitBoxMesh.rotation.y = Math.atan2(forwardVec.x, -forwardVec.z);
      hitBoxActiveTimer = 0.15;
      hitBoxMat.opacity = 0.3; // flash red hitbox

      // Collision checks
      const attackPos = hitBoxMesh.position;
      enemies.forEach((enemy) => {
        const dist = enemy.mesh.position.distanceTo(attackPos);
        if (dist < 2.5) {
          damageEnemy(enemy, 1, forwardVec);
        }
      });

      if (boss && boss.active) {
        const dist = boss.mesh.position.distanceTo(attackPos);
        if (dist < 2.8) {
          damageBoss(1);
        }
      }
    };

    const performSkill = () => {
      if (playerState === PlayerState.ATTACK) return;
      playerState = PlayerState.ATTACK; // play combat frames
      stateTimer = 0.45;
      Sound.playSkill();

      // Trigger ring expanding animation
      ringMesh.position.copy(playerMesh.position);
      ringMesh.position.y = 0.08;
      ringRadius = 0.5;
      ringActiveTimer = 0.5;
      ringMat.opacity = 0.95;

      // Create a gorgeous magic circle particle eruption
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        const speed = 7.0;

        const pGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
        const pMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#818cf8' : '#ec4899',
          transparent: true,
          opacity: 0.9,
        });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.copy(playerMesh.position);
        scene.add(pMesh);

        skillParticles.push({
          mesh: pMesh,
          vx: Math.cos(angle) * speed,
          vy: Math.random() * 4 + 2,
          vz: Math.sin(angle) * speed,
          life: 0.55,
          maxLife: 0.55,
        });
      }

      // Damage slimes caught in the circle
      enemies.forEach((enemy) => {
        const dist = enemy.mesh.position.distanceTo(playerMesh.position);
        if (dist < 6.5) {
          const pushDir = new THREE.Vector3().subVectors(enemy.mesh.position, playerMesh.position).normalize();
          damageEnemy(enemy, 2, pushDir);
        }
      });

      if (boss && boss.active) {
        const dist = boss.mesh.position.distanceTo(playerMesh.position);
        if (dist < 6.8) {
          damageBoss(3); // Ultimate Burst deals 3 damage to the Boss!
        }
      }
    };

    const performDance = () => {
      playerState = PlayerState.DANCE;
      stateTimer = 1.2; // Stay dancing for 1.2s
      Sound.playDance();

      // Floating musical note-like sparkles
      for (let i = 0; i < 8; i++) {
        const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
        const pMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.copy(playerMesh.position).add(new THREE.Vector3(
          (Math.random() - 0.5) * 1.5,
          1.0,
          (Math.random() - 0.5) * 1.5
        ));
        scene.add(pMesh);
        skillParticles.push({
          mesh: pMesh,
          vx: (Math.random() - 0.5) * 2,
          vy: Math.random() * 3 + 1.5,
          vz: (Math.random() - 0.5) * 2,
          life: 0.8,
          maxLife: 0.8,
        });
      }
    };

    // --- MAIN RENDER AND ANIMATION LOOP ---
    const clock = new THREE.Clock();

    const animateGame = () => {
      const delta = clock.getDelta();
      animationTimer += delta;

      // Handle custom settings-based key listeners
      const upKey = settings.keyBindings.up;
      const downKey = settings.keyBindings.down;
      const leftKey = settings.keyBindings.left;
      const rightKey = settings.keyBindings.right;
      const attKey = settings.keyBindings.attack;
      const sklKey = settings.keyBindings.skill;
      const dncKey = settings.keyBindings.dance;

      // Action listener token triggers (from virtual joysticks / mobile taps)
      if (triggerAttackRef.current !== lastAttackToken) {
        lastAttackToken = triggerAttackRef.current;
        performAttack();
      }
      if (triggerSkillRef.current !== lastSkillToken) {
        lastSkillToken = triggerSkillRef.current;
        performSkill();
      }
      if (triggerDanceRef.current !== lastDanceToken) {
        lastDanceToken = triggerDanceRef.current;
        performDance();
      }

      // Check keyboard action bindings
      if (keysPressed[attKey]) {
        keysPressed[attKey] = false;
        performAttack();
      }
      if (keysPressed[sklKey]) {
        keysPressed[sklKey] = false;
        performSkill();
      }
      if (keysPressed[dncKey]) {
        keysPressed[dncKey] = false;
        performDance();
      }

      // Compute Movement Vector
      let dx = 0;
      let dz = 0;

      if (keysPressed[upKey] || keysPressed['ArrowUp']) dz -= 1;
      if (keysPressed[downKey] || keysPressed['ArrowDown']) dz += 1;
      if (keysPressed[leftKey] || keysPressed['ArrowLeft']) dx -= 1;
      if (keysPressed[rightKey] || keysPressed['ArrowRight']) dx += 1;

      // Integrate touch movement
      if (touchVectorRef.current.x !== 0 || touchVectorRef.current.y !== 0) {
        dx += touchVectorRef.current.x;
        // Map touch y-axis to game world z-axis (drag up = move forward/negative z)
        dz -= touchVectorRef.current.y;
      }

      // State state lock updates
      if (stateTimer > 0) {
        stateTimer -= delta;
        if (stateTimer <= 0) {
          playerState = PlayerState.IDLE;
        }
      }

      // Process Player Physics Movement
      if (stateTimer <= 0) {
        if (dx !== 0 || dz !== 0) {
          // Walking state
          playerState = PlayerState.WALK;

          // Normalize vector for constant walk speed across diagonals (8-directional)
          const moveVec = new THREE.Vector3(dx, 0, dz).normalize();
          playerDirection.set(moveVec.x, moveVec.z);

          // Update position
          const nextX = playerMesh.position.x + moveVec.x * playerSpeed * delta;
          const nextZ = playerMesh.position.z + moveVec.z * playerSpeed * delta;

          // Scatter Props Collision Detection (Simple bounding cylinder check)
          let collide = false;
          props.forEach((prop) => {
            const propPos = new THREE.Vector3();
            prop.getWorldPosition(propPos);
            const dist = Math.sqrt((nextX - propPos.x) ** 2 + (nextZ - propPos.z) ** 2);
            if (dist < 0.9) collide = true;
          });

          // Arena boundary clamps (-24.5 to 24.5)
          if (!collide) {
            playerMesh.position.x = Math.max(-24.5, Math.min(24.5, nextX));
            playerMesh.position.z = Math.max(-24.5, Math.min(24.5, nextZ));
          }

          // Sprite flipping calculation: look Left if heading west
          if (dx < 0) {
            isFlippedX = true;
          } else if (dx > 0) {
            isFlippedX = false;
          }
        } else {
          playerState = PlayerState.IDLE;
        }
      }

      // Pin Pointlight to player height
      playerLight.position.copy(playerMesh.position);
      playerLight.position.y += 1.5;

      // --- SPRITE SHEET FRAME MAPPING ---
      // Determine columns based on frame time
      // 4 frames per animation row
      let fps = animationSpeed;
      if (playerState === PlayerState.ATTACK) {
        fps = animationSpeed * 1.6; // "เล่น Animation ไวขึ้น" - run faster on attack
      }
      const frameIndex = Math.floor(animationTimer * fps) % 4;

      let rowIndex = 3; // Row 1 (Idle)
      if (playerState === PlayerState.WALK) rowIndex = 2; // Row 2 (Walk)
      if (playerState === PlayerState.ATTACK) rowIndex = 1; // Row 3 (Attack)
      if (playerState === PlayerState.DANCE) rowIndex = 0; // Row 4 (Dance)

      if (playerTexture) {
        if (isFlippedX) {
          playerTexture.repeat.x = -0.25;
          playerTexture.offset.x = (frameIndex + 1) * 0.25;
        } else {
          playerTexture.repeat.x = 0.25;
          playerTexture.offset.x = frameIndex * 0.25;
        }
        playerTexture.offset.y = rowIndex * 0.25;
      }

      // Billboard Effect: make player mesh copy camera rotation (always facing lens)
      playerMesh.quaternion.copy(camera.quaternion);

      // --- ABILITIES ANIMATION UPDATES ---
      // 1. Attack Hitbox fade
      if (hitBoxActiveTimer > 0) {
        hitBoxActiveTimer -= delta;
        if (hitBoxActiveTimer <= 0) {
          hitBoxMat.opacity = 0;
        }
      }

      // Sword Crescent Slash expand
      if (slashActiveTimer > 0) {
        slashActiveTimer -= delta;
        slashMesh.scale.addScalar(delta * 4.5);
        slashMat.opacity = Math.max(0, slashMat.opacity - delta * 5.0);
        if (slashActiveTimer <= 0) {
          slashMat.opacity = 0;
        }
      }

      // 2. Ultimate Energy ring expand
      if (ringActiveTimer > 0) {
        ringActiveTimer -= delta;
        ringRadius += delta * 12.0; // expand fast
        ringMesh.geometry.dispose();
        // create new outer circle size on the fly
        ringMesh.geometry = new THREE.RingGeometry(ringRadius - 0.4, ringRadius, 32);
        ringMat.opacity = Math.max(0, ringMat.opacity - delta * 2.0);
        if (ringActiveTimer <= 0) {
          ringMat.opacity = 0;
        }
      }

      // --- ENEMIES BEHAVIOUR ---
      enemies.forEach((enemy) => {
        enemy.pulseTimer += delta * 5;

        // Flash indicator timer down
        if (enemy.flashTimer > 0) {
          enemy.flashTimer -= delta;
          // flash mesh emission/colour to feedback damage
          (enemy.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xff3366);
        } else {
          (enemy.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
        }

        // Cute hop pulse movement scale
        const scaleHop = 1.0 + Math.sin(enemy.pulseTimer) * 0.08;
        enemy.mesh.scale.set(scaleHop, 1.0 + Math.cos(enemy.pulseTimer) * 0.12, scaleHop);

        // Slow drifting movement
        enemy.mesh.position.x += enemy.vx * delta;
        enemy.mesh.position.z += enemy.vz * delta;

        // Bounce enemies off boundaries
        if (Math.abs(enemy.mesh.position.x) > 23.5) {
          enemy.vx *= -1;
          enemy.mesh.position.x = Math.sign(enemy.mesh.position.x) * 23.5;
        }
        if (Math.abs(enemy.mesh.position.z) > 23.5) {
          enemy.vz *= -1;
          enemy.mesh.position.z = Math.sign(enemy.mesh.position.z) * 23.5;
        }

        // Slimes damage player on contact
        const pDist = enemy.mesh.position.distanceTo(playerMesh.position);
        if (pDist < 1.1 && statsRef.hp > 0 && enemy.flashTimer <= 0) {
          statsRef.hp = Math.max(0, statsRef.hp - 1);
          enemy.flashTimer = 0.5; // temporary immune trigger
          Sound.playHit();
          onUpdateStats({ ...statsRef });
        }
      });

      // --- VOLUMETRIC PARTICLES RENDER ---
      skillParticles.forEach((p, idx) => {
        p.life -= delta;
        p.mesh.position.x += p.vx * delta;
        p.mesh.position.y += p.vy * delta;
        p.mesh.position.z += p.vz * delta;
        p.vy -= delta * 9.8; // gravity drop

        // shrink on death
        const lifeRatio = Math.max(0, p.life / p.maxLife);
        p.mesh.scale.setScalar(lifeRatio);

        if (p.life <= 0) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          if (Array.isArray(p.mesh.material)) {
            p.mesh.material.forEach((m) => m.dispose());
          } else {
            p.mesh.material.dispose();
          }
          skillParticles.splice(idx, 1);
        }
      });

      // --- RECURRING ENEMY SPAWNER (Every 1-3 seconds) ---
      spawnTimer -= delta;
      if (spawnTimer <= 0) {
        if (enemies.length < 20) {
          const angle = Math.random() * Math.PI * 2;
          const spawnX = Math.cos(angle) * 24.5;
          const spawnZ = Math.sin(angle) * 24.5;
          spawnEnemy(spawnX, spawnZ);
        }
        spawnTimer = 1.0 + Math.random() * 2.0; // Reset to 1-3 seconds
      }

      // --- BOSS STATE MACHINE UPDATE ---
      if (statsRef.kills >= 10 && !bossSpawned && bossLoaded) {
        spawnBoss();
      }

      if (boss && boss.active) {
        boss.pulseTimer += delta;

        // Flash timer
        if (boss.flashTimer > 0) {
          boss.flashTimer -= delta;
          if (Array.isArray(boss.mesh.material)) {
            boss.mesh.material.forEach((mat) => (mat as THREE.MeshBasicMaterial).color.setHex(0xffaa55));
          } else {
            (boss.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xffaa55);
          }
        } else {
          if (Array.isArray(boss.mesh.material)) {
            boss.mesh.material.forEach((mat) => (mat as THREE.MeshBasicMaterial).color.setHex(0xffffff));
          } else {
            (boss.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
          }
        }

        // Bobbing floating motion
        const bobHeight = Math.sin(boss.pulseTimer * 4.0) * 0.15;
        boss.mesh.position.y = 1.85 + bobHeight;

        // Face player / Billboard
        boss.mesh.quaternion.copy(camera.quaternion);

        // Frame index calculation
        const bossFrame = Math.floor(boss.pulseTimer * 6) % 4;
        let bossRow = 1; // Row 2 (Flying/Normal)

        boss.stateTimer -= delta;

        if (boss.state === 'idle') {
          // Drifts towards player
          const toPlayer = new THREE.Vector3().subVectors(playerMesh.position, boss.mesh.position);
          toPlayer.y = 0;
          if (toPlayer.length() > 5.0) {
            toPlayer.normalize();
            boss.mesh.position.x += toPlayer.x * 2.6 * delta;
            boss.mesh.position.z += toPlayer.z * 2.6 * delta;
            boss.isFlippedX = toPlayer.x < 0;
          }

          if (boss.stateTimer <= 0) {
            const pick = Math.random();
            if (pick < 0.5) {
              boss.state = 'lunge_prep';
              boss.stateTimer = 0.8;
            } else {
              boss.state = 'tell';
              boss.stateTimer = 1.4;
            }
          }
        } else if (boss.state === 'lunge_prep') {
          bossRow = 0; // Action frame
          boss.scaleFactor = 1.15 + Math.sin(boss.pulseTimer * 28.0) * 0.08; // heavy shaking

          if (boss.stateTimer <= 0) {
            boss.state = 'lunge';
            boss.stateTimer = 0.9;
            const direction = new THREE.Vector3().subVectors(playerMesh.position, boss.mesh.position);
            direction.y = 0;
            direction.normalize();
            boss.velocity.copy(direction.multiplyScalar(14.0)); // burst charge!
            boss.isFlippedX = boss.velocity.x < 0;
            Sound.playAttack();
          }
        } else if (boss.state === 'lunge') {
          bossRow = 0;
          boss.scaleFactor = 1.1;
          boss.mesh.position.x += boss.velocity.x * delta;
          boss.mesh.position.z += boss.velocity.z * delta;

          // Damage player on touch
          const dist = boss.mesh.position.distanceTo(playerMesh.position);
          if (dist < 1.7 && statsRef.hp > 0 && boss.flashTimer <= 0) {
            statsRef.hp = Math.max(0, statsRef.hp - 2); // Deals 2 damage
            boss.flashTimer = 0.5;
            Sound.playHit();
            onUpdateStats({ ...statsRef });

            // Push player back
            const push = new THREE.Vector3().subVectors(playerMesh.position, boss.mesh.position).normalize();
            playerMesh.position.add(push.multiplyScalar(1.8));
          }

          if (boss.stateTimer <= 0) {
            boss.state = 'idle';
            boss.stateTimer = 1.5 + Math.random();
            boss.velocity.set(0, 0, 0);
            boss.scaleFactor = 1.0;
          }
        } else if (boss.state === 'tell') {
          bossRow = 0;
          // Scale oscillates up and down as tell
          boss.scaleFactor = 1.0 + Math.sin(boss.pulseTimer * 14.0) * 0.35;

          if (boss.stateTimer <= 0) {
            boss.state = 'fire';
            boss.stateTimer = 0.5;
            boss.scaleFactor = 1.2;
            shootBossFireballs();
          }
        } else if (boss.state === 'fire') {
          bossRow = 0;
          if (boss.stateTimer <= 0) {
            boss.state = 'idle';
            boss.stateTimer = 1.8 + Math.random();
            boss.scaleFactor = 1.0;
          }
        }

        // Texture offset mapping
        if (bossTexture) {
          if (boss.isFlippedX) {
            bossTexture.repeat.x = -0.25;
            bossTexture.offset.x = (bossFrame + 1) * 0.25;
          } else {
            bossTexture.repeat.x = 0.25;
            bossTexture.offset.x = bossFrame * 0.25;
          }
          bossTexture.offset.y = bossRow * 0.5;
        }

        boss.mesh.scale.set(boss.scaleFactor, boss.scaleFactor, boss.scaleFactor);
      }

      // --- FALLING FIREBALLS UPDATE ---
      for (let i = fireballs.length - 1; i >= 0; i--) {
        const fb = fireballs[i];
        fb.elapsedTime += delta;

        fb.posY -= fb.speedY * delta;
        fb.mesh.position.y = fb.posY;

        const ratio = Math.min(1.0, fb.elapsedTime / fb.totalTime);
        fb.warningMesh.children.forEach((child) => {
          const meshChild = child as THREE.Mesh;
          const mat = meshChild.material as THREE.MeshBasicMaterial;
          if (meshChild.geometry.type === 'CircleGeometry') {
            mat.opacity = 0.12 + ratio * 0.38;
          } else {
            mat.opacity = 0.4 + ratio * 0.55;
          }
        });

        // Fire tail sparks
        if (Math.random() < 0.28) {
          const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
          const sparkMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
          const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
          sparkMesh.position.copy(fb.mesh.position).add(new THREE.Vector3(
            (Math.random() - 0.5) * 0.4,
            0.4,
            (Math.random() - 0.5) * 0.4
          ));
          scene.add(sparkMesh);
          skillParticles.push({
            mesh: sparkMesh,
            vx: (Math.random() - 0.5) * 2.0,
            vy: Math.random() * 2.0,
            vz: (Math.random() - 0.5) * 2.0,
            life: 0.3,
            maxLife: 0.3
          });
        }

        // Check landing
        if (fb.posY <= 0.2) {
          const tx = fb.targetX;
          const tz = fb.targetZ;

          // Explosion eruption particles
          for (let p = 0; p < 12; p++) {
            const sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
            const sparkMat = new THREE.MeshBasicMaterial({ color: '#f97316' });
            const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
            sparkMesh.position.set(tx, 0.2, tz);
            scene.add(sparkMesh);
            skillParticles.push({
              mesh: sparkMesh,
              vx: Math.cos((p / 12) * Math.PI * 2) * 4.8,
              vy: Math.random() * 4.0 + 2.0,
              vz: Math.sin((p / 12) * Math.PI * 2) * 4.8,
              life: 0.5,
              maxLife: 0.5
            });
          }

          Sound.playHit();

          // Damage check
          const pDist = playerMesh.position.distanceTo(new THREE.Vector3(tx, playerMesh.position.y, tz));
          if (pDist < 1.6 && statsRef.hp > 0) {
            statsRef.hp = Math.max(0, statsRef.hp - 3); // Deals 3 damage
            Sound.playHit();
            onUpdateStats({ ...statsRef });
          }

          // Disposal
          scene.remove(fb.mesh);
          fb.mesh.geometry.dispose();
          if (Array.isArray(fb.mesh.material)) {
            fb.mesh.material.forEach((m) => m.dispose());
          } else {
            fb.mesh.material.dispose();
          }

          scene.remove(fb.warningMesh);
          fb.warningMesh.children.forEach((child) => {
            const m = child as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) {
              m.material.forEach((mat) => mat.dispose());
            } else {
              m.material.dispose();
            }
          });

          fireballs.splice(i, 1);
        }
      }

      // --- WARP PORTAL UPDATE ---
      if (warpGate && warpGate.active) {
        warpGate.pulseTimer += delta;

        warpGate.mesh.rotation.y += delta * 1.5;
        warpGate.ringMesh.rotation.z -= delta * 1.0;

        const pOpacity = 0.3 + Math.sin(warpGate.pulseTimer * 4.0) * 0.15;
        if (warpGate.mesh.children[0]) {
          ((warpGate.mesh.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = pOpacity;
        }

        // Swirling magical blue particle trail
        if (Math.random() < 0.25) {
          const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
          const sparkMat = new THREE.MeshBasicMaterial({ color: '#60a5fa' });
          const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);

          const angle = Math.random() * Math.PI * 2;
          const radius = 0.4 + Math.random() * 0.6;
          sparkMesh.position.set(
            warpGate.mesh.position.x + Math.cos(angle) * radius,
            0.1,
            warpGate.mesh.position.z + Math.sin(angle) * radius
          );
          scene.add(sparkMesh);
          skillParticles.push({
            mesh: sparkMesh,
            vx: -Math.sin(angle) * 1.2,
            vy: Math.random() * 1.5 + 1.0,
            vz: Math.cos(angle) * 1.2,
            life: 1.2,
            maxLife: 1.2
          });
        }

        // Enter Warp Gate check
        const dist = playerMesh.position.distanceTo(warpGate.mesh.position);
        if (dist < 1.3) {
          warpGate.active = false;
          Sound.playSkill();
          if (onGameEnding) {
            onGameEnding();
          }
        }
      }

      // --- SMOOTH CAMERA FOLLOW ---
      const targetCamX = playerMesh.position.x;
      const targetCamY = playerMesh.position.y + 10;
      const targetCamZ = playerMesh.position.z + 11.5;

      // Smoothed interpolation (Lerp)
      camera.position.x += (targetCamX - camera.position.x) * 4.5 * delta;
      camera.position.y += (targetCamY - camera.position.y) * 4.5 * delta;
      camera.position.z += (targetCamZ - camera.position.z) * 4.5 * delta;
      camera.lookAt(playerMesh.position.x, playerMesh.position.y - 0.5, playerMesh.position.z);

      renderer.render(scene, camera);
      requestAnimationFrame(animateGame);
    };

    const animFrame = requestAnimationFrame(animateGame);

    // --- RESPONSIVE LAYOUT CLEANUPS ---
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize);
      
      // Memory teardowns
      if (renderer && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      scene.clear();
      renderer.dispose();
    };
  }, []);

  const handleRespawn = () => {
    onUpdateStats({
      ...stats,
      hp: stats.maxHp,
      score: Math.max(0, stats.score - 500),
    });
    Sound.playDance();
  };

  return (
    <div className="relative h-full w-full overflow-hidden flex flex-col bg-[#050505]">
      {/* Loading Cover */}
      {loading && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#050505] text-neutral-100 p-6">
          <div className="relative h-16 w-16 animate-spin rounded-full border-4 border-zinc-800 border-t-orange-500" />
          <h4 className="mt-6 text-lg font-bold tracking-wider uppercase text-neutral-200">
            Initializing Tactical Matrix...
          </h4>
          <p className="mt-2 text-xs text-zinc-500 font-mono">
            v1.0.4 // BINDING RETRO RENDER PIPELINES
          </p>
        </div>
      )}

      {/* Error Prompt */}
      {loadingError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#050505] text-neutral-100 p-6 text-center">
          <ShieldAlert className="h-14 w-14 text-orange-500 animate-bounce" />
          <h4 className="mt-4 text-lg font-bold uppercase text-orange-400 font-mono">Matrix Offline</h4>
          <p className="mt-2 max-w-sm text-sm text-neutral-400">{loadingError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 flex items-center gap-2 rounded-xl bg-white text-black px-5 py-2.5 text-xs font-bold uppercase transition hover:bg-orange-500 hover:text-white active:scale-95 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            RECONNECT SANBOX
          </button>
        </div>
      )}

      {/* Primary 3D Viewport container */}
      <div ref={mountRef} className="absolute inset-0 z-10 w-full h-full cursor-crosshair" />

      {/* Head-Up-Display (HUD) layer */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none flex flex-col gap-2 select-none">
        {/* Main Stats (Hp and Level) */}
        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/60 p-3 shadow-lg backdrop-blur-md">
          {/* Level Badge */}
          <div className="flex h-10 w-10 flex-col items-center justify-center rounded-xl bg-orange-500/10 border border-orange-500/30 text-center">
            <span className="text-[8px] uppercase font-bold text-orange-400">LVL</span>
            <span className="text-sm font-black text-orange-300 font-mono">{stats.level}</span>
          </div>

          <div className="space-y-1.5">
            {/* HP bar */}
            <div className="flex items-center gap-2">
              <Heart className={`h-4 w-4 text-orange-500 ${stats.hp < stats.maxHp * 0.3 ? 'animate-ping' : ''}`} />
              <div className="relative h-3 w-40 rounded-full bg-zinc-900 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-200"
                  style={{ width: `${Math.max(0, (stats.hp / stats.maxHp) * 100)}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-orange-400">
                {stats.hp}/{stats.maxHp}
              </span>
            </div>

            {/* Score & kills */}
            <div className="flex gap-4 text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
              <span className="flex items-center gap-1">
                <Award className="h-3 w-3 text-orange-500" />
                Score: <strong className="text-zinc-200 font-mono font-bold">{stats.score}</strong>
              </span>
              <span>•</span>
              <span>
                Targets: <strong className="text-zinc-200 font-mono font-bold">{stats.kills}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Boss Health Bar */}
      {bossInfo && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-full max-w-xs px-4 select-none">
          <div className="flex flex-col gap-1.5 rounded-2xl border border-red-500/20 bg-black/85 p-3 shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between text-[10px] tracking-widest font-black text-red-400 uppercase font-mono">
              <span className="flex items-center gap-1.5 animate-pulse">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                LORD RAGNAROK
              </span>
              <span>
                {bossInfo.hp} / {bossInfo.maxHp} HP
              </span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-zinc-950 overflow-hidden border border-red-500/10">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-orange-500 transition-all duration-300"
                style={{ width: `${Math.max(0, (bossInfo.hp / bossInfo.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Back button to main menu */}
      <div className="absolute top-4 right-4 z-20">
        <button
          onClick={() => {
            Sound.playClick();
            onBackToMenu();
          }}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-300 shadow-lg backdrop-blur-md transition hover:bg-white/[0.05] hover:text-white active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-zinc-400" />
          Abort Mission
        </button>
      </div>

      {/* Game Over Screen */}
      {stats.hp <= 0 && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 backdrop-blur-md p-6">
          <div className="max-w-md w-full rounded-[24px] border border-white/10 bg-[#050505] p-8 text-center shadow-2xl">
            <ShieldAlert className="mx-auto h-12 w-12 text-orange-500" />
            <h2 className="mt-4 text-xl font-bold tracking-wider uppercase text-white font-mono">
              Mission Compromised
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              The target entities overrun your matrix grid! Re-configure and redeploy.
            </p>

            <div className="my-6 rounded-xl bg-white/[0.02] p-4 grid grid-cols-2 gap-4 border border-white/5">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 font-mono">TARGETS</span>
                <p className="text-xl font-black text-orange-400 font-mono">{stats.kills}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 font-mono">SCORE</span>
                <p className="text-xl font-black text-white font-mono">{stats.score}</p>
              </div>
            </div>

            <button
              onClick={handleRespawn}
              className="w-full rounded-xl bg-white text-black py-4 text-sm font-bold uppercase tracking-wider hover:bg-orange-500 hover:text-white transition duration-300 active:scale-95 cursor-pointer shadow-lg"
            >
              RESPAWN (-500 PTS)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
