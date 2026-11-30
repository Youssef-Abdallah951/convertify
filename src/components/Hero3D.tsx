import { useRef, useMemo, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Line, MeshReflectorMaterial, Points, PointMaterial } from "@react-three/drei";
import * as THREE from "three";

function Scene({ reduced }: { reduced: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const cubeRef = useRef<THREE.Mesh>(null);
  const { pointer } = useThree();

  const particles = useMemo(() => {
    const count = reduced ? 200 : 800;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = Math.random() * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    return positions;
  }, [reduced]);

  const satellites = useMemo(
    () => [
      { pos: [3.2, 1.2, 0.5] as [number, number, number], color: "#67e8f9" },
      { pos: [-3.0, 0.8, -0.8] as [number, number, number], color: "#a78bfa" },
      { pos: [2.4, -0.6, -2.2] as [number, number, number], color: "#60a5fa" },
      { pos: [-2.2, -0.4, 2.0] as [number, number, number], color: "#67e8f9" },
      { pos: [0.5, 2.6, -1.0] as [number, number, number], color: "#a78bfa" },
      { pos: [-0.8, -2.2, -0.5] as [number, number, number], color: "#60a5fa" },
    ],
    [],
  );

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (cubeRef.current) {
      cubeRef.current.rotation.y = t * 0.35;
      cubeRef.current.rotation.x = Math.sin(t * 0.4) * 0.15;
      cubeRef.current.position.y = Math.sin(t * 0.8) * 0.15;
    }
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, pointer.x * 0.3, 0.05);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -pointer.y * 0.2, 0.05);
    }
  });

  return (
    <group ref={groupRef}>
      <ambientLight intensity={0.25} />
      <pointLight position={[4, 4, 4]} intensity={1.2} color="#67e8f9" />
      <pointLight position={[-4, 2, -3]} intensity={0.9} color="#a78bfa" />
      <pointLight position={[0, -2, 2]} intensity={0.6} color="#60a5fa" />

      <Float speed={1.2} rotationIntensity={0.2} floatIntensity={0.3}>
        <mesh ref={cubeRef}>
          <boxGeometry args={[2.2, 2.2, 2.2]} />
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0.05}
            roughness={0.02}
            transmission={0.85}
            thickness={2}
            ior={1.45}
            attenuationColor="#67e8f9"
            attenuationDistance={3}
            transparent
            opacity={0.9}
          />
          <lineSegments>
            <edgesGeometry args={[new THREE.BoxGeometry(2.2, 2.2, 2.2)]} />
            <lineBasicMaterial color="#ffffff" transparent opacity={0.85} />
          </lineSegments>
        </mesh>
      </Float>

      {satellites.map((s, i) => (
        <Float key={i} speed={1.5 + i * 0.2} rotationIntensity={0.4} floatIntensity={0.6}>
          <mesh position={s.pos}>
            <boxGeometry args={[0.35, 0.35, 0.35]} />
            <meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={0.6} metalness={0.4} roughness={0.2} />
          </mesh>
        </Float>
      ))}

      {satellites.map((s, i) => (
        <Line
          key={`l-${i}`}
          points={[[0, 0, 0], s.pos]}
          color={s.color}
          transparent
          opacity={0.25}
          lineWidth={1}
        />
      ))}

      {!reduced && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.6, 0]}>
          <planeGeometry args={[20, 20]} />
          <MeshReflectorMaterial
            blur={[300, 100]}
            resolution={512}
            mixBlur={1}
            mixStrength={40}
            roughness={1}
            depthScale={1.2}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#050505"
            metalness={0.5}
            mirror={0.5}
          />
        </mesh>
      )}

      <Points positions={particles} stride={3} frustumCulled={false}>
        <PointMaterial transparent color="#ffffff" size={0.03} sizeAttenuation depthWrite={false} opacity={0.5} />
      </Points>
    </group>
  );
}

export function Hero3D({ className }: { className?: string }) {
  const [reduced, setReduced] = useState(false);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = () => setReduced(mq.matches);
    mq.addEventListener("change", handler);
    setMobile(window.innerWidth < 768);
    const onResize = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => {
      mq.removeEventListener("change", handler);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  if (reduced) {
    return (
      <div className={className} style={{ background: "#000" }} />
    );
  }

  return (
    <div className={className} style={{ background: "#000" }}>
      <Canvas
        dpr={mobile ? [1, 1.2] : [1, 2]}
        camera={{ position: [0, 0.5, 6], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene reduced={mobile} />
      </Canvas>
    </div>
  );
}