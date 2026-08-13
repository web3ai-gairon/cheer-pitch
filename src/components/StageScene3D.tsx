import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Stars, Environment } from '@react-three/drei';
import type { Mesh, PerspectiveCamera as PCType } from 'three';
import * as THREE from 'three';
import { BasketBank3D } from './BasketBank3D';

type Props = {
  totalTaps: number;
  ichigoEarned: number;
  /** 0..1 normalized tap rate, drives camera intensity + halo */
  pulseIntensity: number;
  /** Timestamp of last achievement, triggers camera snap */
  lastAchievementAt: number;
  /** Tier index — drives pig tint and orbiter density */
  tier: number;
  /** 0..1 progress towards next threshold */
  anticipation: number;
};

/* ------------------------------------------------------------------ */
/* Strawberry profile (lathe) — shared by orbiter mini-berries        */
/* ------------------------------------------------------------------ */

const STRAWBERRY_PROFILE: Array<[number, number]> = [
  [0.0, 1.05],
  [0.22, 0.95],
  [0.5, 0.8],
  [0.74, 0.58],
  [0.9, 0.32],
  [0.97, 0.04],
  [0.96, -0.22],
  [0.88, -0.46],
  [0.74, -0.66],
  [0.55, -0.82],
  [0.34, -0.94],
  [0.13, -1.02],
  [0.0, -1.06],
];

function makeProfilePoints() {
  return STRAWBERRY_PROFILE.map(([x, y]) => new THREE.Vector2(x, y));
}

/* ------------------------------------------------------------------ */
/* Mini berry (background orbiter)                                    */
/* ------------------------------------------------------------------ */

function MiniBerry({
  position,
  scale,
  hueShift = 0,
}: {
  position: [number, number, number];
  scale: number;
  hueShift?: number;
}) {
  const meshRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.y = clock.elapsedTime * 0.3;
  });
  const color = hueShift > 0 ? '#ff5a8a' : '#d8163e';
  return (
    <Float speed={0.9} rotationIntensity={0.4} floatIntensity={1.2} position={position}>
      <group scale={scale}>
        <mesh ref={meshRef}>
          <latheGeometry args={[makeProfilePoints(), 16]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.28}
            metalness={0.18}
            roughness={0.24}
            clearcoat={0.85}
          />
        </mesh>
        <group position={[0, 1.0, 0]}>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22]}
                rotation={[Math.PI / 2 - 0.4, 0, -a]}
              >
                <coneGeometry args={[0.16, 0.42, 4]} />
                <meshStandardMaterial
                  color="#2d8c3a"
                  emissive="#1a4a20"
                  emissiveIntensity={0.3}
                />
              </mesh>
            );
          })}
        </group>
      </group>
    </Float>
  );
}

/* ------------------------------------------------------------------ */
/* Camera + halo                                                      */
/* ------------------------------------------------------------------ */

function CameraDolly({
  pulse,
  lastAchievementAt,
}: {
  pulse: number;
  lastAchievementAt: number;
}) {
  const snapRef = useRef(0);
  const shakeRef = useRef(0);

  useEffect(() => {
    if (lastAchievementAt > 0) {
      snapRef.current = 1;
      shakeRef.current = 1;
    }
  }, [lastAchievementAt]);

  // Pure trig math each frame — essentially free perf-wise. We layer
  // several sine waves at different frequencies to avoid the camera ever
  // looking robotic, and we keep the orbit angle in front 180° so the pig
  // never shows its tail-only back side.
  useFrame((state, delta) => {
    const cam = state.camera as PCType;
    const t = state.clock.elapsedTime;

    // Multi-frequency motion components (pre-computed once each)
    const slow = Math.sin(t * 0.06);     // 16.6s period — big swoop
    const med = Math.sin(t * 0.16);      // 6.3s period — secondary orbit
    const medCos = Math.cos(t * 0.05);   // 12.5s period — radius breath
    const breath2 = Math.cos(t * 0.18);  // 5.5s period — radius secondary
    const yWave = Math.sin(t * 0.11);    // 9.1s period — vertical sweep
    const fastBob = Math.cos(t * 0.42);  // 2.4s period — fine bob
    const rollWave = Math.sin(t * 0.045); // 22s period — slow roll/tilt

    // Orbit angle — clamped to ±0.85 rad (~±49°) so we mostly see the
    // pig from the front 100° but with dramatic side excursions.
    const orbitAngle = slow * 0.85 + med * 0.12;

    // Radius — pulse pulls in, snap on achievement pulls in harder,
    // breath waves add organic in-out motion.
    const breathRadius = medCos * 2.2 + breath2 * 0.8;
    const baseRadius = 11.5;
    const radius =
      baseRadius + breathRadius - snapRef.current * 3.4 - pulse * 1.2;

    // Shake
    const shakeAmt = shakeRef.current * 0.22;
    const shakeX = (Math.random() - 0.5) * shakeAmt;
    const shakeY = (Math.random() - 0.5) * shakeAmt;

    cam.position.x = Math.sin(orbitAngle) * radius + shakeX;
    cam.position.y = yWave * 2.4 + fastBob * 0.5 + shakeY;
    cam.position.z = Math.cos(orbitAngle) * radius;
    cam.lookAt(0, 0, 0);

    // Subtle camera roll for cinematic flavour (~ ±5°)
    cam.up.set(rollWave * 0.09, 1, 0);

    snapRef.current *= Math.exp(-delta * 2.4);
    shakeRef.current *= Math.exp(-delta * 6);
  });
  return null;
}

function ParticleHalo({ count = 90, pulse }: { count?: number; pulse: number }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 3.0 + Math.random() * 0.6;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 0.9;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, [count]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = clock.elapsedTime * (0.15 + pulse * 0.5);
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#fff3a0"
        size={0.06 + pulse * 0.05}
        sizeAttenuation
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Scene                                                              */
/* ------------------------------------------------------------------ */

export function StageScene3D({
  totalTaps,
  ichigoEarned,
  pulseIntensity,
  lastAchievementAt,
  tier,
  anticipation,
}: Props) {
  const orbiters = useMemo(() => {
    const n = Math.min(40, 6 + ichigoEarned * 2);
    return Array.from({ length: n }, (_, i) => {
      const radius = 4.0 + (i % 5) * 1.4;
      const angle = (i * 137.5 * Math.PI) / 180;
      return {
        position: [
          Math.cos(angle) * radius,
          ((i % 5) - 2) * 1.3,
          Math.sin(angle) * radius - 2,
        ] as [number, number, number],
        scale: 0.32 + (i % 4) * 0.12,
        hueShift: (i % 2) * 0.5,
      };
    });
  }, [ichigoEarned]);

  return (
    <Canvas
      className="absolute inset-0"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 9], fov: 45 }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 6, 5]} intensity={1.5} color="#ffffff" castShadow />
      <pointLight position={[-6, -3, -2]} intensity={1.8} color="#ff66a0" />
      <pointLight position={[4, -4, 3]} intensity={1.2} color="#ffd700" />
      <pointLight position={[0, 6, 4]} intensity={0.9} color="#fff" />

      <Stars radius={80} depth={50} count={1400} factor={3.2} saturation={0} fade speed={1} />
      <ParticleHalo pulse={Math.max(pulseIntensity, anticipation * 0.6)} />
      <BasketBank3D
        totalTaps={totalTaps}
        tier={tier}
        anticipation={anticipation}
        lastAchievementAt={lastAchievementAt}
      />
      {orbiters.map((o, i) => (
        <MiniBerry key={i} position={o.position} scale={o.scale} hueShift={o.hueShift} />
      ))}
      <CameraDolly pulse={pulseIntensity} lastAchievementAt={lastAchievementAt} />
      <Environment preset="night" />
    </Canvas>
  );
}
