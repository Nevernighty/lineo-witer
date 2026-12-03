// Stock simulation turbines with swept aerofoil blades. Dimensions mirror the
// particle solver (rotor radius / hub offset per subtype) so flow and visuals agree.
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Sweep a symmetric aerofoil (NACA-00xx-like) along a path of sections. */
function sweepAerofoil(sections: Array<{ p: THREE.Vector3; chordDir: THREE.Vector3; thickDir: THREE.Vector3; chord: number; t: number }>): THREE.BufferGeometry {
  const M = 14; // points per side
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= M; i++) {
    const x = 0.5 - 0.5 * Math.cos((i / M) * Math.PI);
    const y = 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    ring.push([x, y]);
  }
  for (let i = M - 1; i >= 1; i--) ring.push([ring[i][0], -ring[i][1]]);
  const R = ring.length;
  const pos: number[] = [];
  const tmp = new THREE.Vector3();
  for (const s of sections) {
    for (const [x, y] of ring) {
      tmp.copy(s.p)
        .addScaledVector(s.chordDir, (x - 0.3) * s.chord)
        .addScaledVector(s.thickDir, y * s.t * s.chord);
      pos.push(tmp.x, tmp.y, tmp.z);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < sections.length - 1; j++) {
    for (let i = 0; i < R; i++) {
      const a = j * R + i, b = j * R + ((i + 1) % R), c = a + R, d = b + R;
      idx.push(a, c, b, b, c, d);
    }
  }
  // End caps (fan around first ring point is fine for convex-ish aerofoil)
  const capStart = 0, capEnd = (sections.length - 1) * R;
  for (let i = 1; i < R - 1; i++) {
    idx.push(capStart, capStart + i + 1, capStart + i);
    idx.push(capEnd, capEnd + i, capEnd + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Radial HAWT blade along +Y, rotor plane XY, wind along +Z. */
export function buildHawtBlade(rootR: number, tipR: number, rootChord: number, tipChord: number, twistRootDeg = 18, twistTipDeg = 2, thickness = 0.18) {
  const N = 18;
  const secs = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const r = rootR + (tipR - rootR) * s;
    // Cylindrical root blending into a tapered planform.
    const rootBlend = Math.min(1, s / 0.15);
    const chord = (rootChord * 0.55) * (1 - rootBlend) + (rootChord + (tipChord - rootChord) * s) * rootBlend;
    const th = THREE.MathUtils.degToRad(twistRootDeg + (twistTipDeg - twistRootDeg) * Math.sqrt(s));
    secs.push({
      p: new THREE.Vector3(0, r, 0),
      chordDir: new THREE.Vector3(Math.cos(th), 0, -Math.sin(th)),
      thickDir: new THREE.Vector3(Math.sin(th), 0, Math.cos(th)),
      chord,
      t: thickness * (1 - rootBlend) * 2.2 + thickness * rootBlend * (1 - 0.4 * s),
    });
  }
  return sweepAerofoil(secs);
}

/** Troposkein (eggbeater) blade in the XY plane bowing out along +X. */
function buildTroposkeinBlade(R: number, H: number, chord: number) {
  const N = 28;
  const secs = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const y = (s - 0.5) * H;
    const x = Math.max(R * 0.04, R * Math.sin(Math.PI * s));
    const dx = R * Math.PI * Math.cos(Math.PI * s), dy = H;
    const tangent = new THREE.Vector3(dx, dy, 0).normalize();
    const thickDir = new THREE.Vector3(tangent.y, -tangent.x, 0); // radial-ish normal
    secs.push({ p: new THREE.Vector3(x, y, 0), chordDir: new THREE.Vector3(0, 0, -1), thickDir, chord, t: 0.18 });
  }
  return sweepAerofoil(secs);
}

const visualOmega = (tsr: number, v: number, r: number) => Math.min(4.5, (tsr * Math.max(0, v)) / Math.max(0.5, r));

const BladeMat = ({ color = '#eef2f5' }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.45} metalness={0.08} side={THREE.DoubleSide} />;

interface HawtProps { towerHeight: number; rotorDiameter: number; nacelleSize: number; adjustedSpeed: number; towerColor: string; nacelleColor: string; }

function HawtBase({ towerHeight, rotorDiameter, nacelleSize, adjustedSpeed, towerColor, nacelleColor, nBlades, hubOffset, tsr, tipChordK, rootChordK }: HawtProps & { nBlades: number; hubOffset: number; tsr: number; tipChordK: number; rootChordK: number }) {
  const spin = useRef<THREE.Group>(null);
  const R = rotorDiameter * 0.49;
  const hubR = Math.max(0.35, nacelleSize * 0.22);
  const blade = useMemo(() => buildHawtBlade(hubR * 0.8, R, R * rootChordK, R * tipChordK), [R, hubR, rootChordK, tipChordK]);
  const towerGeom = useMemo(() => new THREE.CylinderGeometry(towerHeight * 0.011 + 0.18, towerHeight * 0.02 + 0.3, towerHeight, 20), [towerHeight]);
  useFrame((_, dt) => { if (spin.current) spin.current.rotation.z -= visualOmega(tsr, adjustedSpeed, R) * Math.min(dt, 0.05); });
  const nacL = nacelleSize * 1.15, nacR = nacelleSize * 0.24;
  return (
    <>
      <mesh geometry={towerGeom} position={[0, towerHeight / 2, 0]} castShadow>
        <meshStandardMaterial color={towerColor} roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Capsule nacelle along the wind axis */}
      <mesh position={[0, towerHeight, -nacL * 0.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[nacR, nacL, 6, 16]} />
        <meshStandardMaterial color={nacelleColor} roughness={0.4} metalness={0.15} />
      </mesh>
      <group position={[0, towerHeight, hubOffset]}>
        <group ref={spin}>
          {/* Spinner */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, hubR * 0.5]}>
            <coneGeometry args={[hubR, hubR * 1.6, 20]} />
            <meshStandardMaterial color="#f4f6f8" roughness={0.35} />
          </mesh>
          <mesh>
            <sphereGeometry args={[hubR * 0.95, 16, 12]} />
            <meshStandardMaterial color="#d8dde2" roughness={0.4} />
          </mesh>
          {Array.from({ length: nBlades }).map((_, i) => (
            <mesh key={i} geometry={blade} rotation={[0, 0, (i * Math.PI * 2) / nBlades]} castShadow>
              <BladeMat />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}

export const HAWT3Model: React.FC<HawtProps> = (p) => <HawtBase {...p} nBlades={3} hubOffset={p.nacelleSize * 0.5} tsr={7} rootChordK={0.11} tipChordK={0.035} />;
export const HAWT2Model: React.FC<HawtProps> = (p) => <HawtBase {...p} nBlades={2} hubOffset={p.nacelleSize * 0.4} tsr={9} rootChordK={0.1} tipChordK={0.03} />;

interface VProps { towerHeight: number; rotorDiameter: number; adjustedSpeed: number; towerColor: string; }

export const MicroModel: React.FC<VProps> = ({ towerHeight, rotorDiameter, adjustedSpeed, towerColor }) => {
  const spin = useRef<THREE.Group>(null);
  const R = rotorDiameter * 0.39;
  const blade = useMemo(() => buildHawtBlade(0.35, R, R * 0.16, R * 0.06, 22, 4, 0.14), [R]);
  useFrame((_, dt) => { if (spin.current) spin.current.rotation.z -= visualOmega(5, adjustedSpeed, R) * Math.min(dt, 0.05); });
  return (
    <>
      <mesh position={[0, towerHeight / 2, 0]}>
        <cylinderGeometry args={[0.14, 0.22, towerHeight, 12]} />
        <meshStandardMaterial color={towerColor} roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[0, towerHeight, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.32, 1.1, 6, 12]} />
        <meshStandardMaterial color="#d9dee3" roughness={0.4} />
      </mesh>
      {/* Tail vane keeps the micro rotor yawed into the wind */}
      <mesh position={[0, towerHeight, -1.1]}><boxGeometry args={[0.06, 0.06, 1.6]} /><meshStandardMaterial color="#9aa4ad" /></mesh>
      <mesh position={[0, towerHeight + 0.2, -1.9]}><boxGeometry args={[0.04, 1.1, 0.9]} /><meshStandardMaterial color="#b7c0c8" /></mesh>
      <group ref={spin} position={[0, towerHeight, 0.8]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.15]}><coneGeometry args={[0.36, 0.6, 16]} /><meshStandardMaterial color="#f2f4f6" /></mesh>
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh key={i} geometry={blade} rotation={[0, 0, (i * Math.PI * 2) / 5]}><BladeMat color="#f6f7f8" /></mesh>
        ))}
      </group>
    </>
  );
};

export const DarrieusModel: React.FC<VProps> = ({ towerHeight, rotorDiameter, adjustedSpeed, towerColor }) => {
  const spin = useRef<THREE.Group>(null);
  const R = rotorDiameter * 0.22;
  const H = towerHeight * 0.6;
  const blade = useMemo(() => buildTroposkeinBlade(R, H, R * 0.16), [R, H]);
  useFrame((_, dt) => { if (spin.current) spin.current.rotation.y += visualOmega(4.5, adjustedSpeed, R) * Math.min(dt, 0.05); });
  return (
    <>
      <mesh position={[0, (towerHeight * 0.2) / 2, 0]}>
        <cylinderGeometry args={[0.3, 0.45, towerHeight * 0.2, 12]} />
        <meshStandardMaterial color={towerColor} roughness={0.5} metalness={0.3} />
      </mesh>
      <group ref={spin} position={[0, towerHeight * 0.5, 0]}>
        {/* Central torque tube runs through the whole rotor */}
        <mesh><cylinderGeometry args={[0.16, 0.16, H * 1.04, 12]} /><meshStandardMaterial color="#9aa5b0" metalness={0.5} roughness={0.35} /></mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={blade} rotation={[0, (i * Math.PI * 2) / 3, 0]}><BladeMat color="#dfe6ec" /></mesh>
        ))}
      </group>
    </>
  );
};

export const SavoniusModel: React.FC<VProps> = ({ towerHeight, rotorDiameter, adjustedSpeed, towerColor }) => {
  const spin = useRef<THREE.Group>(null);
  const rb = rotorDiameter * 0.15;           // bucket radius
  const off = rb * 0.8;                      // overlap ≈ 0.2·D_bucket → outer radius ≈ 0.27·D
  const H = towerHeight * 0.5;
  const plateR = off + rb;
  useFrame((_, dt) => { if (spin.current) spin.current.rotation.y += visualOmega(0.9, adjustedSpeed, plateR) * Math.min(dt, 0.05); });
  return (
    <>
      <mesh position={[0, (towerHeight * 0.5) / 2, 0]}>
        <cylinderGeometry args={[0.22, 0.36, towerHeight * 0.5, 12]} />
        <meshStandardMaterial color={towerColor} roughness={0.5} metalness={0.3} />
      </mesh>
      <group ref={spin} position={[0, towerHeight * 0.75, 0]}>
        {[1, -1].map((sgn) => (
          <group key={sgn} rotation={[0, sgn > 0 ? 0 : Math.PI, 0]}>
            <mesh position={[off * 0.5, 0, 0]}>
              <cylinderGeometry args={[rb, rb, H * 0.96, 24, 1, true, 0, Math.PI]} />
              <meshStandardMaterial color="#c3ccd4" roughness={0.4} metalness={0.35} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        {[H / 2, -H / 2].map((y) => (
          <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[plateR, plateR, 0.12, 32]} /><meshStandardMaterial color="#7d8790" metalness={0.4} roughness={0.4} /></mesh>
        ))}
        <mesh><cylinderGeometry args={[0.1, 0.1, H * 1.1, 8]} /><meshStandardMaterial color="#9aa5b0" metalness={0.5} /></mesh>
      </group>
    </>
  );
};
