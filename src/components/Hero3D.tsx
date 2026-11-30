import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import * as THREE from "three";

export function Hero3D({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const lightMode = resolvedTheme === "light";

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.innerWidth < 768;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100,
    );
    camera.position.set(0, 0.5, 6);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.2 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight, false);

    const root = new THREE.Group();
    scene.add(root);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, lightMode ? 0.55 : 0.25));
    const light1 = new THREE.PointLight(lightMode ? 0xf59e42 : 0x67e8f9, 1.2, 30);
    light1.position.set(4, 4, 4);
    scene.add(light1);
    const light2 = new THREE.PointLight(lightMode ? 0xffd6ad : 0xa78bfa, 0.9, 30);
    light2.position.set(-4, 2, -3);
    scene.add(light2);
    const light3 = new THREE.PointLight(lightMode ? 0xf59e42 : 0x60a5fa, 0.6, 30);
    light3.position.set(0, -2, 2);
    scene.add(light3);

    // Central glass cube
    const cubeSize = 2.2;
    const cubeGeometry = new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize);
    const cubeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.02,
      transmission: 0.85,
      thickness: 2,
      ior: 1.45,
      attenuationColor: new THREE.Color(lightMode ? 0xf59e42 : 0x67e8f9),
      attenuationDistance: 3,
      transparent: true,
      opacity: 0.9,
    });
    const cube = new THREE.Mesh(cubeGeometry, cubeMaterial);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cubeGeometry),
      new THREE.LineBasicMaterial({ color: lightMode ? 0x242424 : 0xffffff, transparent: true, opacity: lightMode ? 0.7 : 0.85 }),
    );
    cube.add(edges);
    root.add(cube);

    // Satellites
    const satelliteData = [
      { pos: [3.2, 1.2, 0.5] as [number, number, number], color: lightMode ? 0xf59e42 : 0x67e8f9 },
      { pos: [-3.0, 0.8, -0.8] as [number, number, number], color: lightMode ? 0xffd6ad : 0xa78bfa },
      { pos: [2.4, -0.6, -2.2] as [number, number, number], color: lightMode ? 0xf59e42 : 0x60a5fa },
      { pos: [-2.2, -0.4, 2.0] as [number, number, number], color: lightMode ? 0xf59e42 : 0x67e8f9 },
      { pos: [0.5, 2.6, -1.0] as [number, number, number], color: lightMode ? 0xffd6ad : 0xa78bfa },
      { pos: [-0.8, -2.2, -0.5] as [number, number, number], color: lightMode ? 0xf59e42 : 0x60a5fa },
    ];

    const satellites = satelliteData.map((s, i) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.35, 0.35),
        new THREE.MeshStandardMaterial({
          color: s.color,
          emissive: s.color,
          emissiveIntensity: 0.6,
          metalness: 0.4,
          roughness: 0.2,
        }),
      );
      mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
      root.add(mesh);
      return { mesh, baseY: s.pos[1], index: i };
    });

    // Connecting lines
    const linePositions = new Float32Array(satelliteData.length * 6);
    satelliteData.forEach((s, i) => {
      linePositions[i * 6] = 0;
      linePositions[i * 6 + 1] = 0;
      linePositions[i * 6 + 2] = 0;
      linePositions[i * 6 + 3] = s.pos[0];
      linePositions[i * 6 + 4] = s.pos[1];
      linePositions[i * 6 + 5] = s.pos[2];
    });
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    const lines = new THREE.LineSegments(
      lineGeometry,
      new THREE.LineBasicMaterial({ color: lightMode ? 0x77716b : 0xffffff, transparent: true, opacity: lightMode ? 0.35 : 0.25 }),
    );
    root.add(lines);

    // Particles
    const particleCount = mobile ? 200 : 800;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 12;
      particlePositions[i * 3 + 1] = Math.random() * 6;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    const particles = new THREE.Points(
      particleGeometry,
      new THREE.PointsMaterial({
        color: lightMode ? 0xf59e42 : 0xffffff,
        size: 0.03,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    root.add(particles);

    // Reflective floor
    const floorGeometry = new THREE.PlaneGeometry(20, 20);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: lightMode ? 0xfff4e8 : 0x050505,
      metalness: lightMode ? 0.2 : 0.6,
      roughness: lightMode ? 0.4 : 0.25,
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.6;
    root.add(floor);

    // Mouse interaction target
    const target = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      target.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      target.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove);

    const onResize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    window.addEventListener("resize", onResize);
    onResize();

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      cube.rotation.y = t * 0.35;
      cube.rotation.x = Math.sin(t * 0.4) * 0.15;
      cube.position.y = Math.sin(t * 0.8) * 0.15;

      satellites.forEach((s) => {
        s.mesh.position.y = s.baseY + Math.sin(t * 1.2 + s.index) * 0.15;
        s.mesh.rotation.x = t * 0.5 + s.index;
        s.mesh.rotation.y = t * 0.3 + s.index;
      });

      particles.rotation.y = t * 0.05;

      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, target.x * 0.3, 0.05);
      root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, -target.y * 0.2, 0.05);

      renderer.render(scene, camera);
    };

    if (!reducedMotion) {
      animate();
    } else {
      renderer.render(scene, camera);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);

      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Points) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach((material) => material.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [lightMode]);

  return (
    <div ref={containerRef} className={className} style={{ position: "relative" }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
    </div>
  );
}