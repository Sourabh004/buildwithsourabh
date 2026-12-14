/**
 * The split-portal desk: a person on an office chair between a coding desk (Tech) and a
 * gaming rig (Gaming). `mode` decides which desk he faces; the chair springs round and the
 * room lighting crossfades with it. Unlike the rest of the site this scene is lit for a
 * realistic look: standard (PBR) materials, a soft contact blob, screen glow and RGB spill.
 * Kept light on purpose: no shadow maps and no post-processing, so the page scrolls smoothly.
 */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { easing } from "maath";
import * as THREE from "three";
import { C, Rig, SceneCanvas, useSceneOpts } from "./kit";

type Mode = "tech" | "gaming";
/** 0 = tech, 1 = gaming — damped every frame and shared by every part of the room */
type Mix = { current: number };
type V3 = [number, number, number];

const COL = {
  skin: "#C68A62",
  hair: "#1C1512",
  hoodie: "#2D6A70",
  hoodieDark: "#245459",
  jeans: "#34445E",
  shoe: "#ECECEC",
  sole: "#2A2A2A",
  walnut: "#8A5A3B",
  blackTop: "#1D1F24",
  metal: "#2B2C30",
  chrome: "#B8BCC2",
  alu: "#C9CDD2",
  fabric: "#2A2B2F",
  bezel: "#121316",
  screen: "#141B17",
};
const YAW = { tech: Math.PI / 4, gaming: -Math.PI / 4 };
const DESK_DIST = 0.69; // desk centre offset on each axis (≈0.98 from the chair)

/** Standard PBR only: the physical "sheen" variant looked a touch softer but cost a lot of GPU time */
const Mat = ({ color, rough = 0.7, metal = 0 }: { color: string; rough?: number; metal?: number; sheen?: number }) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
);

/** Unlit, for anything that emits light (screens, LEDs) */
const Glow = ({ color, opacity, matRef, boost = 1 }: { color: string; opacity?: number; matRef?: (m: THREE.MeshBasicMaterial | null) => void; boost?: number }) => {
  const c = useMemo(() => new THREE.Color(color).multiplyScalar(boost), [color, boost]);
  return <meshBasicMaterial ref={matRef} color={c} transparent={opacity !== undefined} opacity={opacity ?? 1} toneMapped={false} />;
};

const LookAt = ({ target }: { target: V3 }) => {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.lookAt(...target);
  }, [camera, target]);
  return null;
};

/** Capsule stretched between two points */
const Limb = ({ a, b, r, color, rough = 0.85, sheen = 0 }: { a: V3; b: V3; r: number; color: string; rough?: number; sheen?: number }) => {
  const ka = a.join();
  const kb = b.join();
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { pos: va.clone().lerp(vb, 0.5), quat: q, len: dir.length() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ka, kb]);
  return (
    <mesh position={pos} quaternion={quat}>
      <capsuleGeometry args={[r, len, 8, 24]} />
      <Mat color={color} rough={rough} sheen={sheen} />
    </mesh>
  );
};

const Plane = ({ w, h, color, position, rotation }: { w: number; h: number; color: string; position: V3; rotation?: V3 }) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[w, h]} />
    <Glow color={color} />
  </mesh>
);

/** Black film over a screen that darkens it while its desk isn't the active one */
const Dimmer = ({ w, h, z, mix, when }: { w: number; h: number; z: number; mix: Mix; when: Mode }) => {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    if (!mat.current) return;
    const away = when === "tech" ? mix.current : 1 - mix.current;
    mat.current.opacity = away * 0.55;
  });
  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial ref={mat} color="#000" transparent opacity={0} toneMapped={false} />
    </mesh>
  );
};

/** Desk: top + slim metal frame. Local +z faces the chair. */
const Desk = ({ top, rough, children }: { top: string; rough: number; children: ReactNode }) => (
  <group>
    <RoundedBox args={[1.3, 0.05, 0.8]} radius={0.012} smoothness={3} position={[0, 0.975, 0]}>
      <Mat color={top} rough={rough} />
    </RoundedBox>
    {[-0.58, 0.58].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        {[-0.3, 0.3].map((z) => (
          <mesh key={z} position={[0, 0.475, z]}>
            <boxGeometry args={[0.045, 0.95, 0.045]} />
            <Mat color={COL.metal} rough={0.4} metal={0.6} />
          </mesh>
        ))}
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.045, 0.04, 0.66]} />
          <Mat color={COL.metal} rough={0.4} metal={0.6} />
        </mesh>
      </group>
    ))}
    <mesh position={[0, 0.92, -0.3]}>
      <boxGeometry args={[1.12, 0.06, 0.03]} />
      <Mat color={COL.metal} rough={0.4} metal={0.6} />
    </mesh>
    {children}
  </group>
);

/** Monitor on a stand. Screen content goes in children, centred on the panel face. */
const Monitor = ({ w, h, lift, position, glow, children }: { w: number; h: number; lift: number; position: V3; glow: string; children: ReactNode }) => (
  <group position={position}>
    <RoundedBox args={[0.26, 0.015, 0.18]} radius={0.006} position={[0, 0.008, 0]}>
      <Mat color={COL.metal} rough={0.35} metal={0.7} />
    </RoundedBox>
    <mesh position={[0, lift / 2, -0.04]}>
      <boxGeometry args={[0.05, lift, 0.025]} />
      <Mat color={COL.metal} rough={0.35} metal={0.7} />
    </mesh>
    <group position={[0, lift + h / 2 - 0.04, 0]}>
      <RoundedBox args={[w, h, 0.035]} radius={0.01} smoothness={3}>
        <Mat color={COL.bezel} rough={0.45} />
      </RoundedBox>
      <group position={[0, 0, 0.019]}>{children}</group>
      {/* screen light spilling onto the face and desk */}
    </group>
  </group>
);

/* ───────────────────────── Tech desk ───────────────────────── */

const CODE = [
  { w: 0.24, c: "#F77F1A", x: 0 },
  { w: 0.16, c: "#4FD1C5", x: 0.035 },
  { w: 0.28, c: "#E8E2D0", x: 0.035 },
  { w: 0.1, c: "#C6F24E", x: 0.07 },
  { w: 0.2, c: "#FF7A9C", x: 0.07 },
  { w: 0.15, c: "#4FD1C5", x: 0.035 },
  { w: 0.26, c: "#FCAD50", x: 0 },
  { w: 0.09, c: "#E8E2D0", x: 0.035 },
];

const Laptop = ({ mix }: { mix: Mix }) => {
  const lines = useRef<(THREE.Mesh | null)[]>([]);
  const caret = useRef<THREE.Mesh>(null);
  const { still } = useSceneOpts();
  const H = 0.27;

  useFrame(({ clock }) => {
    const t = still ? 0 : clock.getElapsedTime();
    lines.current.forEach((m, i) => {
      if (!m) return;
      const y = -H / 2 + ((i * (H / CODE.length) + t * 0.05) % H);
      m.position.y = y;
      const edge = THREE.MathUtils.clamp((H / 2 - Math.abs(y)) / 0.03, 0, 1);
      m.scale.x = Math.max(edge, 0.001);
    });
    if (caret.current) caret.current.visible = Math.floor(t * 2.5) % 2 === 0 && mix.current < 0.5;
  });

  return (
    <group position={[0, 1.0, 0.12]}>
      <RoundedBox args={[0.52, 0.018, 0.34]} radius={0.007} smoothness={3} position={[0, 0.009, 0]}>
        <Mat color={COL.alu} rough={0.3} metal={0.7} />
      </RoundedBox>
      {/* keyboard well + trackpad */}
      <mesh position={[0, 0.0185, -0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.44, 0.14]} />
        <Mat color="#26282C" rough={0.6} />
      </mesh>
      <mesh position={[0, 0.0185, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.16, 0.09]} />
        <Mat color="#B3B7BC" rough={0.35} metal={0.5} />
      </mesh>
      <group position={[0, 0.018, -0.17]} rotation={[-0.3, 0, 0]}>
        <RoundedBox args={[0.52, 0.34, 0.012]} radius={0.006} smoothness={3} position={[0, 0.17, 0]}>
          <Mat color={COL.alu} rough={0.3} metal={0.7} />
        </RoundedBox>
        <group position={[0, 0.175, 0.007]}>
          <Plane w={0.48} h={0.3} color={COL.screen} position={[0, 0, 0]} />
          {CODE.map((l, i) => (
            <mesh key={i} ref={(el) => (lines.current[i] = el)} position={[-0.19 + l.x + l.w / 2, 0, 0.001]}>
              <planeGeometry args={[l.w, 0.012]} />
              <Glow color={l.c} />
            </mesh>
          ))}
          <mesh ref={caret} position={[0.15, -0.12, 0.002]}>
            <planeGeometry args={[0.01, 0.022]} />
            <Glow color="#C6F24E" />
          </mesh>
          <Dimmer w={0.48} h={0.3} z={0.003} mix={mix} when="tech" />
        </group>
      </group>
    </group>
  );
};

/** n8n-style flow: a pulse hops node to node, each node pops as it lands */
const FlowScreen = ({ mix }: { mix: Mix }) => {
  const pulse = useRef<THREE.Mesh>(null);
  const nodes = useRef<(THREE.Mesh | null)[]>([]);
  const { still } = useSceneOpts();
  const xs = [-0.21, -0.07, 0.07, 0.21];
  const ys = [0.02, 0.08, -0.05, 0.02];
  const colors = ["#F77F1A", "#019EA5", "#9B5DE5", "#C6F24E"];

  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.getElapsedTime();
    const u = (t * 0.55) % 1;
    const seg = Math.min(Math.floor(u * 3), 2);
    const k = u * 3 - seg;
    if (pulse.current) {
      pulse.current.position.x = THREE.MathUtils.lerp(xs[seg], xs[seg + 1], k);
      pulse.current.position.y = THREE.MathUtils.lerp(ys[seg], ys[seg + 1], k);
    }
    nodes.current.forEach((n, i) => {
      if (!n) return;
      const lit = i === seg + 1 && k > 0.85 ? 1.3 : 1;
      easing.damp3(n.scale, [lit, lit, 1], 0.08, dt);
    });
  });

  return (
    <group>
      <Plane w={0.6} h={0.34} color="#1B2320" position={[0, 0, 0]} />
      {[-0.1, 0, 0.1].map((y) => (
        <Plane key={y} w={0.6} h={0.002} color="#28342D" position={[0, y, 0.001]} />
      ))}
      {xs.slice(0, -1).map((x, i) => {
        const dx = xs[i + 1] - x;
        const dy = ys[i + 1] - ys[i];
        return (
          <mesh key={`l${i}`} position={[x + dx / 2, ys[i] + dy / 2, 0.002]} rotation={[0, 0, Math.atan2(dy, dx)]}>
            <planeGeometry args={[Math.hypot(dx, dy), 0.006]} />
            <Glow color="#8A968D" />
          </mesh>
        );
      })}
      {xs.map((x, i) => (
        <mesh key={`n${i}`} ref={(el) => (nodes.current[i] = el)} position={[x, ys[i], 0.003]}>
          <planeGeometry args={[0.07, 0.07]} />
          <Glow color={colors[i]} />
        </mesh>
      ))}
      <mesh ref={pulse} position={[xs[0], ys[0], 0.005]}>
        <circleGeometry args={[0.015, 16]} />
        <Glow color="#FAF0D7" />
      </mesh>
      <Plane w={0.14} h={0.016} color="#C6F24E" position={[-0.21, -0.14, 0.002]} />
      <Dimmer w={0.6} h={0.34} z={0.007} mix={mix} when="tech" />
    </group>
  );
};

const Mug = () => {
  const steam = useRef<(THREE.Mesh | null)[]>([]);
  const { still } = useSceneOpts();
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.getElapsedTime();
    steam.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.45 + i / 3) % 1;
      m.position.y = 0.11 + u * 0.24;
      m.position.x = Math.sin(u * 6 + i) * 0.02;
      m.scale.setScalar(Math.max(Math.sin(u * Math.PI), 0.001));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(u * Math.PI);
    });
  });
  return (
    <group position={[0.45, 1.0, 0.18]}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.04, 0.036, 0.1, 24]} />
        <Mat color="#F2EFE8" rough={0.25} />
      </mesh>
      <mesh position={[0, 0.098, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.035, 20]} />
        <Mat color="#3B2416" rough={0.2} />
      </mesh>
      <mesh position={[0.045, 0.05, 0]}>
        <torusGeometry args={[0.024, 0.008, 8, 16]} />
        <Mat color="#F2EFE8" rough={0.25} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => (steam.current[i] = el)}>
          <sphereGeometry args={[0.025, 10, 10]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.3} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

const Plant = () => (
  <group position={[0.48, 1.0, -0.22]}>
    <mesh position={[0, 0.06, 0]}>
      <cylinderGeometry args={[0.06, 0.045, 0.12, 20]} />
      <Mat color="#C9B8A0" rough={0.9} />
    </mesh>
    {[
      [0, 0.2, 0, 0.07],
      [0.05, 0.16, 0.03, 0.055],
      [-0.05, 0.17, -0.02, 0.06],
      [0.01, 0.26, -0.03, 0.05],
    ].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} scale={[1, 1.2, 1]}>
        <icosahedronGeometry args={[r, 1]} />
        <Mat color={i % 2 ? "#3F7D4E" : "#4F9460"} rough={0.8} />
      </mesh>
    ))}
  </group>
);

const Lamp = ({ mix }: { mix: Mix }) => {
  const light = useRef<THREE.PointLight>(null);
  const bulb = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const on = 1 - mix.current;
    if (light.current) light.current.intensity = on * 2.2;
    bulb.current?.color.set(on > 0.5 ? "#FFE3A3" : "#5A5348");
  });
  return (
    <group position={[-0.5, 1.0, -0.2]}>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.024, 24]} />
        <Mat color={COL.metal} rough={0.35} metal={0.7} />
      </mesh>
      <Limb a={[0, 0.02, 0]} b={[0.03, 0.4, 0.04]} r={0.01} color={COL.metal} rough={0.35} />
      <Limb a={[0.03, 0.4, 0.04]} b={[0.18, 0.46, 0.17]} r={0.01} color={COL.metal} rough={0.35} />
      <mesh position={[0.2, 0.43, 0.19]} rotation={[0.55, 0, -0.55]}>
        <coneGeometry args={[0.07, 0.11, 24, 1, true]} />
        <meshStandardMaterial color={COL.metal} roughness={0.35} metalness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.21, 0.4, 0.2]}>
        <sphereGeometry args={[0.028, 14, 14]} />
        <meshBasicMaterial ref={bulb} color="#FFE3A3" toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0.24, 0.32, 0.26]} color="#FFC47A" distance={2.2} decay={2} intensity={2.2} />
    </group>
  );
};

/* ───────────────────────── Gaming rig ───────────────────────── */

/** One hue clock for every RGB part, offset per part so the colours chase around the rig */
const useRgb = (mix: Mix) => {
  const mats = useRef<{ m: THREE.MeshBasicMaterial; off: number }[]>([]);
  const add = (off: number) => (m: THREE.MeshBasicMaterial | null) => {
    if (m && !mats.current.some((e) => e.m === m)) mats.current.push({ m, off });
  };
  const { still } = useSceneOpts();
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.getElapsedTime();
    const on = mix.current;
    for (const { m, off } of mats.current) m.color.setHSL((t * 0.18 + off) % 1, 0.25 + on * 0.7, 0.12 + on * 0.45);
  });
  return add;
};

const GameScreen = ({ mix }: { mix: Mix }) => {
  const enemies = useRef<(THREE.Mesh | null)[]>([]);
  const enemyMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const cross = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  const hp = useRef<THREE.Mesh>(null);
  const { still } = useSceneOpts();

  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.getElapsedTime();
    const spots = [Math.sin(t * 1.3) * 0.28, Math.sin(t * 0.9 + 2) * 0.3, Math.sin(t * 1.6 + 4) * 0.26];
    enemies.current.forEach((e, i) => {
      if (!e) return;
      e.position.x = spots[i];
      e.position.y = -0.005 + Math.abs(Math.sin(t * 6 + i)) * 0.01;
    });
    if (cross.current) {
      easing.damp(cross.current.position, "x", spots[0] + Math.sin(t * 7) * 0.01, 0.12, dt);
      easing.damp(cross.current.position, "y", 0.012 + Math.cos(t * 5) * 0.008, 0.12, dt);
    }
    const shooting = mix.current > 0.5 && (t * 2.2) % 1 < 0.14;
    if (flash.current) flash.current.visible = shooting;
    enemyMats.current[0]?.color.set(shooting ? "#FFFFFF" : "#FF5A6E");
    if (hp.current) {
      const w = 0.55 + Math.sin(t * 0.4) * 0.35;
      hp.current.scale.x = w;
      hp.current.position.x = -0.32 + (0.15 * w) / 2;
    }
  });

  return (
    <group>
      <Plane w={0.86} h={0.21} color="#4B3A8F" position={[0, 0.105, 0]} />
      <Plane w={0.86} h={0.21} color="#24402E" position={[0, -0.105, 0]} />
      <Plane w={0.86} h={0.004} color="#FCAD50" position={[0, 0, 0.001]} />
      {[-0.34, -0.2, 0.05, 0.27].map((x, i) => (
        <Plane key={x} w={0.09} h={0.045 + (i % 2) * 0.035} color="#33275F" position={[x, 0.025 + (i % 2) * 0.018, 0.001]} />
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => (enemies.current[i] = el)} position={[0, 0, 0.003]}>
          <planeGeometry args={[0.025, 0.045]} />
          <meshBasicMaterial ref={(m) => (enemyMats.current[i] = m)} color="#FF5A6E" toneMapped={false} />
        </mesh>
      ))}
      <group ref={cross} position={[0, 0.012, 0.005]}>
        <Plane w={0.045} h={0.005} color="#C6F24E" position={[0, 0, 0]} />
        <Plane w={0.005} h={0.045} color="#C6F24E" position={[0, 0, 0]} />
      </group>
      <mesh position={[0.28, -0.16, 0.004]} rotation={[0, 0, 0.35]}>
        <planeGeometry args={[0.2, 0.055]} />
        <Glow color="#0E0E10" />
      </mesh>
      <mesh ref={flash} position={[0.19, -0.11, 0.006]} rotation={[0, 0, 0.8]}>
        <circleGeometry args={[0.03, 5]} />
        <Glow color="#FFD36B" />
      </mesh>
      <Plane w={0.15} h={0.016} color="#0E0E10" position={[-0.32, -0.18, 0.003]} />
      <mesh ref={hp} position={[-0.32, -0.18, 0.005]}>
        <planeGeometry args={[0.15, 0.01]} />
        <Glow color="#C6F24E" />
      </mesh>
      <mesh position={[0.37, 0.15, 0.003]}>
        <circleGeometry args={[0.04, 20]} />
        <Glow color="#0E0E10" opacity={0.7} />
      </mesh>
      <Dimmer w={0.86} h={0.42} z={0.009} mix={mix} when="gaming" />
    </group>
  );
};

const GamingRig = ({ mix }: { mix: Mix }) => {
  const rgb = useRgb(mix);
  const fans = useRef<(THREE.Mesh | null)[]>([]);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const { still } = useSceneOpts();

  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.getElapsedTime();
    fans.current.forEach((f) => f && (f.rotation.z -= dt * (2 + mix.current * 10)));
    lights.current.forEach((l, i) => {
      if (!l) return;
      l.intensity = mix.current * 3.2;
      l.color.setHSL((t * 0.18 + i * 0.5) % 1, 0.9, 0.55);
    });
  });

  return (
    <>
      <Monitor w={0.9} h={0.46} lift={0.2} position={[-0.08, 1.0, -0.2]} glow="#8C7BFF">
        <GameScreen mix={mix} />
      </Monitor>

      {/* keyboard with RGB rows */}
      <group position={[-0.06, 1.0, 0.23]}>
        <RoundedBox args={[0.44, 0.022, 0.14]} radius={0.006} smoothness={3} position={[0, 0.011, 0]}>
          <Mat color="#1A1B1F" rough={0.5} />
        </RoundedBox>
        {[-0.042, -0.014, 0.014, 0.042].map((z, i) => (
          <mesh key={z} position={[0, 0.0235, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.41, 0.02]} />
            <Glow color="#222" matRef={rgb(i * 0.1)} />
          </mesh>
        ))}
      </group>
      {/* desk mat + mouse */}
      <mesh position={[0.1, 1.0015, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.95, 0.3]} />
        <Mat color="#15161A" rough={0.95} />
      </mesh>
      <mesh position={[0.36, 1.016, 0.23]} scale={[0.75, 0.45, 1.15]}>
        <sphereGeometry args={[0.04, 20, 16]} />
        <Mat color="#1A1B1F" rough={0.35} />
      </mesh>

      {/* PC tower: dark glass front, spinning RGB fans */}
      <group position={[0.5, 1.24, -0.12]}>
        <RoundedBox args={[0.2, 0.46, 0.4]} radius={0.01} smoothness={3}>
          <Mat color="#18191D" rough={0.25} metal={0.3} />
        </RoundedBox>
        {[0.11, -0.05].map((y, i) => (
          <mesh key={y} ref={(el) => (fans.current[i] = el)} position={[0, y, 0.202]}>
            <torusGeometry args={[0.06, 0.009, 8, 32]} />
            <Glow color="#333" matRef={rgb(0.3 + i * 0.2)} />
          </mesh>
        ))}
        <mesh position={[0, -0.19, 0.202]}>
          <planeGeometry args={[0.14, 0.008]} />
          <Glow color="#333" matRef={rgb(0.7)} />
        </mesh>
      </group>

      {/* neon bar behind the rig + desk underglow */}
      <mesh position={[-0.05, 1.86, -0.38]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.012, 1.0, 4, 8]} />
        <Glow color="#333" matRef={rgb(0)} />
      </mesh>
      <mesh position={[0, 0.945, 0.4]}>
        <boxGeometry args={[1.2, 0.008, 0.008]} />
        <Glow color="#333" matRef={rgb(0.2)} />
      </mesh>

      {[-0.5, 0.5].map((x, i) => (
        <pointLight key={x} ref={(el) => (lights.current[i] = el)} position={[x, 1.5, 0.55]} distance={2.8} decay={2} intensity={0} />
      ))}
    </>
  );
};

/* ───────────────────────── Person ───────────────────────── */

/** Limb segment that narrows from `ra` at a to `rb` at b, with rounded joints at both ends */
const Taper = ({
  a,
  b,
  ra,
  rb,
  color,
  rough = 0.85,
  sheen = 0,
  caps = true,
}: {
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  color: string;
  rough?: number;
  sheen?: number;
  caps?: boolean;
}) => {
  const ka = a.join();
  const kb = b.join();
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { pos: va.clone().lerp(vb, 0.5), quat: q, len: dir.length() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ka, kb]);
  return (
    <>
      <mesh position={pos} quaternion={quat}>
        {/* cylinder "top" points along +y, which is rotated onto a→b, so top = b end */}
        <cylinderGeometry args={[rb, ra, len, 28, 1, true]} />
        <Mat color={color} rough={rough} sheen={sheen} />
      </mesh>
      {caps && (
        <>
          <mesh position={a}>
            <sphereGeometry args={[ra, 28, 18]} />
            <Mat color={color} rough={rough} sheen={sheen} />
          </mesh>
          <mesh position={b}>
            <sphereGeometry args={[rb, 28, 18]} />
            <Mat color={color} rough={rough} sheen={sheen} />
          </mesh>
        </>
      )}
    </>
  );
};

/** Hoodie torso as a lathe: hips → waist → chest → sloping shoulders → neck base */
const TORSO_PROFILE: [number, number][] = [
  [0.001, -0.02],
  [0.15, -0.01],
  [0.172, 0.06],
  [0.168, 0.16],
  [0.157, 0.26],
  [0.165, 0.36],
  [0.182, 0.46],
  [0.19, 0.55],
  [0.186, 0.61],
  [0.165, 0.665],
  [0.12, 0.705],
  [0.07, 0.735],
  [0.001, 0.75],
];
const TORSO_SCALE: V3 = [1.3, 1, 0.74];

const Torso = ({ torsoRef }: { torsoRef: React.RefObject<THREE.Mesh> }) => {
  const geo = useMemo(() => new THREE.LatheGeometry(TORSO_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 48), []);
  return (
    <mesh ref={torsoRef} geometry={geo} scale={TORSO_SCALE}>
      <Mat color={COL.hoodie} rough={0.88} sheen={0.3} />
    </mesh>
  );
};

/** Hand: palm, knuckles, four fingers that tap independently, thumb */
const Hand = ({ side, fingers }: { side: 1 | -1; fingers: (i: number) => (g: THREE.Group | null) => void }) => (
  <group>
    <RoundedBox args={[0.066, 0.022, 0.07]} radius={0.01} smoothness={4}>
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </RoundedBox>
    <mesh position={[0, 0.002, -0.034]} rotation={[0, 0, Math.PI / 2]}>
      <capsuleGeometry args={[0.012, 0.045, 6, 12]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
    {[0, 1, 2, 3].map((i) => (
      <group key={i} ref={fingers(i)} position={[(-0.024 + i * 0.016) * side, 0, -0.038]} rotation={[-0.35, 0, 0]}>
        <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0078, i === 0 ? 0.024 : i === 3 ? 0.026 : 0.034, 6, 10]} />
          <Mat color={COL.skin} rough={0.5} sheen={0.12} />
        </mesh>
      </group>
    ))}
    <mesh position={[-side * 0.04, -0.004, -0.016]} rotation={[Math.PI / 2, 0, side * 0.6]}>
      <capsuleGeometry args={[0.009, 0.028, 6, 10]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
  </group>
);

const Arm = ({
  side,
  forearm,
  fingers,
}: {
  side: 1 | -1;
  forearm: (g: THREE.Group | null) => void;
  fingers: (i: number) => (g: THREE.Group | null) => void;
}) => {
  const shoulder: V3 = [side * 0.235, 0.63, 0.0];
  const elbow: V3 = [side * 0.27, 0.33, -0.27];
  // hand relative to the elbow pivot, so the forearm swings as one piece
  const hand: V3 = [-side * 0.12, 0.01, -0.46];
  const wrist: V3 = [hand[0] * 0.87, hand[1] * 0.87, hand[2] * 0.87];
  return (
    <group>
      {/* deltoid under the hoodie */}
      <mesh position={[side * 0.22, 0.645, 0.0]} scale={[1, 0.9, 1.05]}>
        <sphereGeometry args={[0.075, 28, 20]} />
        <Mat color={COL.hoodie} rough={0.88} sheen={0.3} />
      </mesh>
      <Taper a={shoulder} b={elbow} ra={0.066} rb={0.052} color={COL.hoodie} rough={0.88} sheen={0.3} />
      <group ref={forearm} position={elbow}>
        <Taper a={[0, 0, 0]} b={wrist} ra={0.052} rb={0.043} color={COL.hoodie} rough={0.88} sheen={0.3} />
        {/* ribbed cuff + wrist */}
        <mesh position={wrist} rotation={[Math.PI / 2 - 0.05, 0, 0]}>
          <torusGeometry args={[0.04, 0.011, 10, 24]} />
          <Mat color={COL.hoodieDark} rough={0.95} sheen={0.3} />
        </mesh>
        <Taper
          a={wrist}
          b={[hand[0], hand[1], hand[2] + 0.02]}
          ra={0.026}
          rb={0.024}
          color={COL.skin}
          rough={0.5}
          sheen={0.12}
          caps={false}
        />
        <group position={[hand[0], hand[1] - 0.004, hand[2] - 0.008]}>
          <Hand side={side} fingers={fingers} />
        </group>
      </group>
    </group>
  );
};

const Head = ({ phones }: { phones: React.RefObject<THREE.Group> }) => (
  <>
    {/* cranium, face, jaw, chin, cheekbones, nose, ears */}
    <mesh position={[0, 0.02, 0.012]} scale={[0.9, 1, 1.06]}>
      <sphereGeometry args={[0.12, 48, 40]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
    <mesh position={[0, -0.045, -0.03]} scale={[0.8, 0.95, 0.88]}>
      <sphereGeometry args={[0.1, 40, 32]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
    <mesh position={[0, -0.118, -0.068]} scale={[1.15, 0.8, 0.95]}>
      <sphereGeometry args={[0.036, 20, 16]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={`c${s}`} position={[s * 0.058, -0.018, -0.078]}>
        <sphereGeometry args={[0.036, 18, 14]} />
        <Mat color={COL.skin} rough={0.5} sheen={0.12} />
      </mesh>
    ))}
    <mesh position={[0, -0.02, -0.12]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
      <coneGeometry args={[0.019, 0.05, 14]} />
      <Mat color={COL.skin} rough={0.5} sheen={0.12} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={`e${s}`} position={[s * 0.108, -0.012, 0.012]} scale={[0.32, 0.68, 0.5]} rotation={[0, s * 0.3, 0]}>
        <sphereGeometry args={[0.045, 16, 14]} />
        <Mat color="#B97C55" rough={0.55} sheen={0.12} />
      </mesh>
    ))}
    {/* short hair: cap, back, a slight fringe */}
    <mesh position={[0, 0.03, 0.014]} scale={[0.94, 1.02, 1.1]}>
      <sphereGeometry args={[0.125, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
      <Mat color={COL.hair} rough={0.9} />
    </mesh>
    <mesh position={[0, 0.0, 0.045]} scale={[0.92, 0.95, 0.82]}>
      <sphereGeometry args={[0.112, 36, 28]} />
      <Mat color={COL.hair} rough={0.9} />
    </mesh>
    <mesh position={[0, 0.075, -0.075]} rotation={[0.5, 0, Math.PI / 2]}>
      <capsuleGeometry args={[0.025, 0.11, 6, 16]} />
      <Mat color={COL.hair} rough={0.9} />
    </mesh>

    {/* headset slides on for gaming */}
    <group ref={phones} scale={0.001}>
      <mesh position={[0, 0.02, 0.012]}>
        <torusGeometry args={[0.138, 0.014, 10, 40, Math.PI]} />
        <Mat color="#151518" rough={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.128, -0.018, 0.012]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.055, 0.055, 0.045, 28]} />
            <Mat color="#151518" rough={0.4} />
          </mesh>
          <mesh position={[0, s * 0.024, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.044, 0.005, 8, 28]} />
            <Glow color={C.orange} />
          </mesh>
        </group>
      ))}
      <Limb a={[-0.14, -0.045, -0.02]} b={[-0.06, -0.1, -0.13]} r={0.006} color="#151518" rough={0.4} />
    </group>
  </>
);

const Person = ({ mix }: { mix: Mix }) => {
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const phones = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group | null>(null);
  const right = useRef<THREE.Group | null>(null);
  const fingers = useRef<(THREE.Group | null)[]>([]);
  const { still } = useSceneOpts();
  const fingerRef = (base: number) => (i: number) => (g: THREE.Group | null) => {
    fingers.current[base + i] = g;
  };

  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.getElapsedTime();
    const m = mix.current;
    const type = 1 - m;
    const breath = Math.sin(t * 1.5);
    if (body.current) body.current.rotation.x = -0.05 - m * 0.07 + breath * 0.008;
    if (torso.current) torso.current.scale.set(TORSO_SCALE[0] + breath * 0.008, 1, TORSO_SCALE[2] + breath * 0.012);
    if (head.current) {
      // coding: glances laptop ↔ monitor; gaming: locked on with small reactions
      head.current.rotation.y = type * Math.sin(t * 0.7) * 0.22 + m * Math.sin(t * 9) * 0.015;
      head.current.rotation.x = 0.14 * type - 0.02 * m + Math.sin(t * 2.1) * 0.015;
    }
    if (phones.current) {
      const s = Math.max(m, 0.001);
      easing.damp3(phones.current.scale, [s, s, s], 0.2, dt);
    }
    if (left.current) {
      left.current.rotation.x = Math.sin(t * 2.3) * 0.02 * type + Math.sin(t * 7) * 0.025 * m;
      left.current.rotation.y = m * 0.08;
    }
    if (right.current) {
      right.current.rotation.x = Math.sin(t * 2.1 + 1) * 0.02 * type;
      // to the mouse when gaming: slow tracking + small flicks
      right.current.rotation.y = m * (-0.42 + Math.sin(t * 1.3) * 0.08 + Math.sin(t * 11) * 0.02);
    }
    // fingers: fast independent taps while coding; WASD rhythm on the left + clicks on the right while gaming
    fingers.current.forEach((g, i) => {
      if (!g) return;
      const hand = i < 4 ? 0 : 1;
      const k = i % 4;
      const tap = Math.max(0, Math.sin(t * (15 + k * 2.3) + k * 1.9 + hand * 2.4));
      const game =
        hand === 0
          ? Math.max(0, Math.sin(t * 6 + k * 1.4)) * (k === 1 || k === 2 ? 1 : 0.3)
          : k === 1 && (t * 2.2) % 1 < 0.14
            ? 1
            : 0;
      g.rotation.x = -0.35 - (tap * type + game * m) * 0.45;
    });
  });

  return (
    <group>
      {/* legs: thighs on the seat narrowing to the knee, calves, ankles, trainers */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Taper a={[s * 0.1, 0.72, 0.03]} b={[s * 0.115, 0.715, -0.4]} ra={0.092} rb={0.064} color={COL.jeans} rough={0.85} sheen={0.22} />
          <Taper a={[s * 0.115, 0.715, -0.4]} b={[s * 0.125, 0.13, -0.45]} ra={0.06} rb={0.043} color={COL.jeans} rough={0.85} sheen={0.22} caps={false} />
          <mesh position={[s * 0.118, 0.52, -0.395]} scale={[0.95, 1.9, 1]}>
            <sphereGeometry args={[0.056, 24, 18]} />
            <Mat color={COL.jeans} rough={0.85} sheen={0.22} />
          </mesh>
          <group position={[s * 0.128, 0.045, -0.5]}>
            <RoundedBox args={[0.1, 0.075, 0.21]} radius={0.032} smoothness={4} position={[0, 0.005, 0.02]}>
              <Mat color={COL.shoe} rough={0.55} />
            </RoundedBox>
            <mesh position={[0, -0.002, -0.08]} scale={[1, 0.62, 1.2]}>
              <sphereGeometry args={[0.05, 20, 16]} />
              <Mat color={COL.shoe} rough={0.55} />
            </mesh>
            <mesh position={[0, -0.032, 0]}>
              <boxGeometry args={[0.104, 0.016, 0.27]} />
              <Mat color={COL.sole} rough={0.8} />
            </mesh>
          </group>
        </group>
      ))}

      <group ref={body} position={[0, 0.74, 0.02]}>
        {/* pelvis on the seat */}
        <mesh position={[0, 0.03, 0.01]} scale={[1.3, 0.62, 1.05]}>
          <sphereGeometry args={[0.165, 32, 24]} />
          <Mat color={COL.jeans} rough={0.85} sheen={0.22} />
        </mesh>
        <Torso torsoRef={torso} />
        {/* hoodie hem, collar and the hood bunched behind the neck */}
        <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.3, 0.74, 1]}>
          <torusGeometry args={[0.168, 0.02, 10, 40]} />
          <Mat color={COL.hoodieDark} rough={0.95} sheen={0.3} />
        </mesh>
        <mesh position={[0, 0.745, 0.005]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.068, 0.026, 12, 32]} />
          <Mat color={COL.hoodieDark} rough={0.95} sheen={0.3} />
        </mesh>
        <mesh position={[0, 0.7, 0.115]} scale={[1.55, 0.72, 0.8]}>
          <sphereGeometry args={[0.1, 28, 20]} />
          <Mat color={COL.hoodieDark} rough={0.95} sheen={0.3} />
        </mesh>
        {/* neck */}
        <mesh position={[0, 0.8, -0.005]}>
          <cylinderGeometry args={[0.046, 0.054, 0.12, 24]} />
          <Mat color={COL.skin} rough={0.5} sheen={0.12} />
        </mesh>

        <Arm side={-1} forearm={(g) => (left.current = g)} fingers={fingerRef(0)} />
        <Arm side={1} forearm={(g) => (right.current = g)} fingers={fingerRef(4)} />

        <group ref={head} position={[0, 0.955, -0.015]}>
          <Head phones={phones} />
        </group>
      </group>
    </group>
  );
};

/* ───────────────────────── Chair ───────────────────────── */

const Chair = () => (
  <group>
    {Array.from({ length: 5 }).map((_, i) => {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      return (
        <group key={i} rotation={[0, a, 0]}>
          <mesh position={[0.15, 0.085, 0]} rotation={[0, 0, 0.08]}>
            <boxGeometry args={[0.3, 0.035, 0.045]} />
            <Mat color={COL.metal} rough={0.35} metal={0.6} />
          </mesh>
          <mesh position={[0.29, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.035, 14]} />
            <Mat color="#111" rough={0.5} />
          </mesh>
        </group>
      );
    })}
    <mesh position={[0, 0.3, 0]}>
      <cylinderGeometry args={[0.022, 0.022, 0.42, 14]} />
      <Mat color={COL.chrome} rough={0.15} metal={1} />
    </mesh>
    <mesh position={[0, 0.17, 0]}>
      <cylinderGeometry args={[0.04, 0.045, 0.16, 16]} />
      <Mat color="#111" rough={0.5} />
    </mesh>
    <mesh position={[0, 0.54, 0.02]}>
      <boxGeometry args={[0.24, 0.04, 0.24]} />
      <Mat color={COL.metal} rough={0.4} metal={0.5} />
    </mesh>
    {/* seat cushion */}
    <RoundedBox args={[0.54, 0.1, 0.5]} radius={0.045} smoothness={4} position={[0, 0.62, 0]}>
      <Mat color={COL.fabric} rough={0.95} />
    </RoundedBox>
    {/* armrests */}
    {[-1, 1].map((s) => (
      <group key={s} position={[s * 0.3, 0, 0.05]}>
        <mesh position={[0, 0.72, 0.02]}>
          <boxGeometry args={[0.035, 0.2, 0.05]} />
          <Mat color={COL.metal} rough={0.4} metal={0.5} />
        </mesh>
        <RoundedBox args={[0.07, 0.035, 0.26]} radius={0.015} position={[0, 0.83, -0.02]}>
          <Mat color="#1A1A1D" rough={0.7} />
        </RoundedBox>
      </group>
    ))}
    {/* mesh backrest with an orange frame */}
    <mesh position={[0, 0.75, 0.29]} rotation={[-0.1, 0, 0]}>
      <boxGeometry args={[0.06, 0.26, 0.04]} />
      <Mat color={COL.metal} rough={0.4} metal={0.5} />
    </mesh>
    <group position={[0, 1.06, 0.32]} rotation={[-0.12, 0, 0]}>
      <RoundedBox args={[0.5, 0.48, 0.05]} radius={0.03} smoothness={4}>
        <Mat color="#E66F12" rough={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.44, 0.42, 0.052]} radius={0.025} smoothness={4}>
        <Mat color="#26272B" rough={1} />
      </RoundedBox>
    </group>
  </group>
);

/* ───────────────────────── Room ───────────────────────── */

/** Radial fade used as a fake contact shadow (one tiny canvas, drawn once) */
const blobTexture = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(20,18,15,0.34)");
  grad.addColorStop(0.55, "rgba(20,18,15,0.16)");
  grad.addColorStop(1, "rgba(20,18,15,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const Room = ({ mode }: { mode: Mode }) => {
  const { still } = useSceneOpts();
  const mix = useRef<Mix>({ current: mode === "gaming" ? 1 : 0 }).current;
  const root = useRef<THREE.Group>(null);
  const swivel = useRef<THREE.Group>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const yaw = useRef(YAW[mode]);
  const scene = useThree((s) => s.scene);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    easing.damp(mix, "current", mode === "gaming" ? 1 : 0, still ? 0.01 : 0.6, dt);
    // smooth, bounce-free swivel (critically damped, ~1s)
    easing.damp(yaw, "current", YAW[mode], still ? 0.01 : 0.5, dt);
    if (swivel.current) swivel.current.rotation.y = yaw.current;
    scene.environmentIntensity = 0.8 - mix.current * 0.45;
    // gaming: room light drops so the RGB carries the scene
    if (key.current) key.current.intensity = 2.2 - mix.current * 1.1;
    if (hemi.current) hemi.current.intensity = 0.5 - mix.current * 0.25;
  });

  return (
    <group ref={root}>
      {/* studio reflections built from light panels (no HDR download) */}
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={1.4} position={[0, 4, 3]} scale={[6, 2, 1]} color="#FFF4E6" />
        <Lightformer intensity={0.7} position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} color="#CFE2FF" />
        <Lightformer intensity={0.7} position={[4, 2, -1]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} color="#FFDDB8" />
      </Environment>
      <hemisphereLight ref={hemi} args={["#FFF3E0", "#3A3530", 0.5]} />
      <directionalLight
        ref={key}
        position={[2.2, 4.2, 3]}
        intensity={2.2}
      />
      <directionalLight position={[-3, 2.5, -2]} intensity={0.6} color="#BFD8FF" />

      {/* soft painted blob instead of real shadows: grounds the setup for free */}
      <mesh position={[0, 0.002, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.9, 40]} />
        <meshBasicMaterial map={blobTexture} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      <group position={[-DESK_DIST, 0, -DESK_DIST]} rotation={[0, Math.PI / 4, 0]}>
        <Desk top={COL.walnut} rough={0.55}>
          <Monitor w={0.64} h={0.38} lift={0.34} position={[0, 1.0, -0.22]} glow="#A9D4FF">
            <FlowScreen mix={mix} />
          </Monitor>
          <Laptop mix={mix} />
          <Mug />
          <Plant />
          <Lamp mix={mix} />
        </Desk>
      </group>

      <group position={[DESK_DIST, 0, -DESK_DIST]} rotation={[0, -Math.PI / 4, 0]}>
        <Desk top={COL.blackTop} rough={0.45}>
          <GamingRig mix={mix} />
        </Desk>
      </group>

      <group ref={swivel} rotation={[0, yaw.current, 0]}>
        <Chair />
        <Person mix={mix} />
      </group>
    </group>
  );
};

const LOOK: V3 = [0, 1.0, -0.4];

export const DeskScene = ({ active, mode }: { active: boolean; mode: Mode }) => (
  <SceneCanvas active={active} camera={[0, 2.25, 3.75]} fov={36} passive lights={false}>
    <LookAt target={LOOK} />
    <Rig strength={0.18}>
      <Room mode={mode} />
    </Rig>
  </SceneCanvas>
);
