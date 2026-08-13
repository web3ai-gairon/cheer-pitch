import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import * as THREE from 'three';
import { MAX_TAPS } from '../lib/thresholds';

/**
 * Simple basket that fills with strawberries continuously dropping from above
 * as taps accumulate (~1 berry per 500 taps). Each new berry physically falls
 * and settles with a tiny bounce.
 */

type Props = {
  totalTaps: number;
  tier: number;
  anticipation: number;
  lastAchievementAt: number;
};

const MAX_BERRIES = 400;
const TAPS_PER_BERRY = MAX_TAPS / MAX_BERRIES; // 100 — 少人数テストでもすぐ落ち始める

/**
 * Stack layout: 80 slots in 11 layers, hexagonal-ish packing inside the
 * basket interior. Bottom-up fill so the pile grows like a real fruit bowl.
 */
const BERRY_SLOTS: Array<{
  pos: [number, number, number];
  scale: number;
  rotY: number;
}> = (() => {
  const out: Array<{
    pos: [number, number, number];
    scale: number;
    rotY: number;
  }> = [];
  // 10+18+26+32+38+42+44+44+42+38+32+22+12 = 400
  const layers: Array<{ y: number; count: number; rScale: number }> = [
    { y: -0.90, count: 10, rScale: 0.40 },
    { y: -0.76, count: 18, rScale: 0.60 },
    { y: -0.62, count: 26, rScale: 0.75 },
    { y: -0.48, count: 32, rScale: 0.86 },
    { y: -0.34, count: 38, rScale: 0.94 },
    { y: -0.20, count: 42, rScale: 0.98 },
    { y: -0.06, count: 44, rScale: 1.0 },
    { y: 0.08, count: 44, rScale: 1.0 },
    { y: 0.22, count: 42, rScale: 0.98 },
    { y: 0.36, count: 38, rScale: 0.92 },
    { y: 0.50, count: 32, rScale: 0.84 },
    { y: 0.64, count: 22, rScale: 0.70 },
    { y: 0.80, count: 12, rScale: 0.55 },
  ];
  const maxR = 1.4;
  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li];
    for (let i = 0; i < layer.count; i++) {
      const angle =
        (i / layer.count) * Math.PI * 2 + li * 0.42 + Math.random() * 0.3;
      const r = layer.rScale * maxR * (0.45 + Math.random() * 0.55);
      out.push({
        pos: [
          Math.cos(angle) * r,
          layer.y + (Math.random() - 0.5) * 0.08,
          Math.sin(angle) * r,
        ],
        // Smaller berries to fit 400 in the basket without overlap madness
        scale: 0.10 + Math.random() * 0.035,
        rotY: Math.random() * Math.PI * 2,
      });
    }
  }
  return out.slice(0, MAX_BERRIES);
})();

function BerryMesh() {
  return (
    <group>
      {/* Body — vertical-ish ellipsoid */}
      <mesh scale={[1, 1.12, 1]}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshPhysicalMaterial
          color="#dc1838"
          emissive="#ff3d60"
          emissiveIntensity={0.22}
          roughness={0.32}
          clearcoat={0.65}
        />
      </mesh>
      {/* Tiny green cap */}
      <mesh position={[0, 1.05, 0]} scale={[0.55, 0.35, 0.55]}>
        <coneGeometry args={[1, 1, 6]} />
        <meshStandardMaterial color="#2d8c3a" />
      </mesh>
    </group>
  );
}

/**
 * Each new berry mounts fresh with this component → it falls from above,
 * settles with a tiny bounce, then locks. Because we key by index, only
 * the newly-revealed berry (current tier) ever runs the falling phase —
 * already-landed berries stay put with zero animation cost.
 */
function FallingBerry({
  finalPos,
  scale,
  rotY,
}: {
  finalPos: [number, number, number];
  scale: number;
  rotY: number;
}) {
  const groupRef = useRef<Group>(null);
  const stateRef = useRef({
    y: finalPos[1] + 4 + Math.random() * 0.8,
    vel: 0,
    landed: false,
    bounceCount: 0,
    spinVel: (Math.random() - 0.5) * 4,
  });

  useFrame((_, delta) => {
    if (!groupRef.current || stateRef.current.landed) return;
    const s = stateRef.current;
    const dt = Math.min(0.05, delta);

    s.vel -= 24 * dt; // gravity
    s.y += s.vel * dt;
    groupRef.current.rotation.x += s.spinVel * dt;

    if (s.y <= finalPos[1]) {
      s.y = finalPos[1];
      s.bounceCount++;
      if (s.bounceCount >= 2 || Math.abs(s.vel) < 0.6) {
        s.landed = true;
        s.vel = 0;
      } else {
        s.vel = -s.vel * 0.35;
      }
    }
    groupRef.current.position.y = s.y;
  });

  return (
    <group
      ref={groupRef}
      position={[finalPos[0], finalPos[1] + 4, finalPos[2]]}
      rotation={[0, rotY, 0]}
      scale={scale}
    >
      <BerryMesh />
    </group>
  );
}

function Basket() {
  return (
    <group>
      {/* Bottom disc */}
      <mesh position={[0, -1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.45, 40]} />
        <meshStandardMaterial
          color="#c89968"
          roughness={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Tapered side wall (open top) */}
      <mesh>
        <cylinderGeometry args={[1.85, 1.45, 2.0, 40, 1, true]} />
        <meshPhysicalMaterial
          color="#dcb586"
          transparent
          opacity={0.42}
          roughness={0.55}
          clearcoat={0.5}
          clearcoatRoughness={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Top rim */}
      <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.85, 0.075, 14, 44]} />
        <meshStandardMaterial color="#a87850" roughness={0.5} metalness={0.05} />
      </mesh>

      {/* Bottom rim (matching the top) */}
      <mesh position={[0, -1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.05, 12, 40]} />
        <meshStandardMaterial color="#a87850" roughness={0.5} />
      </mesh>
    </group>
  );
}

export function BasketBank3D({
  totalTaps,
  tier: _tier,
  anticipation: _anticipation,
  lastAchievementAt: _lastAchievementAt,
}: Props) {
  const groupRef = useRef<Group>(null);
  // Continuous spawn from totalTaps (~1 berry per 500 taps) so drops feel
  // constant rather than tied to threshold celebrations.
  const visibleCount = Math.min(
    MAX_BERRIES,
    Math.floor(totalTaps / TAPS_PER_BERRY)
  );

  // Pre-extract memoized berry slots
  const slots = useMemo(() => BERRY_SLOTS, []);

  // Gentle bob/idle motion for the whole basket
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = Math.sin(t * 0.5) * 0.04;
    groupRef.current.rotation.y = Math.sin(t * 0.22) * 0.04;
  });

  return (
    <group ref={groupRef}>
      <Basket />
      {slots.slice(0, visibleCount).map((slot, i) => (
        <FallingBerry
          key={i}
          finalPos={slot.pos}
          scale={slot.scale}
          rotY={slot.rotY}
        />
      ))}
    </group>
  );
}
