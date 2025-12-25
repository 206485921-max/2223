
import React, { useRef, useMemo, useState, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Float, Stars, Sparkles } from '@react-three/drei';
import { AppState, HandData, PhotoItem } from '../types';
import { COLORS, PARTICLE_COUNT, GLITTER_COUNT, COLOR_PARTICLE_COUNT, GIFT_COUNT, TREE_HEIGHT, TREE_RADIUS, XMAS_PALETTE } from '../constants';

interface TreeVisualsProps {
  appState: AppState;
  handData: HandData | null;
  photos: PhotoItem[];
  selectedPhotoId: string | null;
  onPhotoClick: (id: string | null) => void;
}

const BURST_COUNT = 30;
const MAX_BURSTS = 5;

const TreeVisuals: React.FC<TreeVisualsProps> = ({ appState, handData, photos, selectedPhotoId, onPhotoClick }) => {
  const { camera, raycaster, mouse, scene, viewport } = useThree();
  const instancedMeshRef = useRef<THREE.InstancedMesh>(null);
  const giftMeshRef = useRef<THREE.InstancedMesh>(null);
  const photoGroupRef = useRef<THREE.Group>(null);
  const glitterRef = useRef<THREE.Points>(null);
  const colorfulRef = useRef<THREE.Points>(null);
  const burstRef = useRef<THREE.Points>(null);
  const starRef = useRef<THREE.Mesh>(null);
  
  const tempObject = new THREE.Object3D();
  const [activeBursts, setActiveBursts] = useState<{ pos: THREE.Vector3; startTime: number; id: number }[]>([]);

  // 1. 基础粒子数据（主圣诞树装饰）
  const ornamentData = useMemo(() => {
    const data = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      data.push({
        yOffset: Math.random(), 
        angleOffset: Math.random() * Math.PI * 2,
        speedFactor: 0.8 + Math.random() * 0.4,
        scatterPos: new THREE.Vector3((Math.random() - 0.5) * 55, (Math.random() - 0.5) * 55, (Math.random() - 0.5) * 55),
        size: 0.02 + Math.random() * 0.045,
        phase: Math.random() * Math.PI * 2
      });
    }
    return data;
  }, []);

  // 2. 彩色流光粒子
  const colorfulData = useMemo(() => {
    const positions = new Float32Array(COLOR_PARTICLE_COUNT * 3);
    const colors = new Float32Array(COLOR_PARTICLE_COUNT * 3);
    const meta = [];
    for (let i = 0; i < COLOR_PARTICLE_COUNT; i++) {
      const color = new THREE.Color(XMAS_PALETTE[Math.floor(Math.random() * XMAS_PALETTE.length)]);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
      meta.push({
        yBase: Math.random(),
        angleOffset: Math.random() * Math.PI * 2,
        radiusOffset: 0.6 + Math.random() * 2.0,
        speed: 0.25 + Math.random() * 0.6,
        scatterPos: new THREE.Vector3((Math.random() - 0.5) * 65, (Math.random() - 0.5) * 65, (Math.random() - 0.5) * 65),
      });
    }
    return { positions, colors, meta };
  }, []);

  const giftTargets = useMemo(() => {
    const gifts = [];
    for (let i = 0; i < GIFT_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = (Math.random() * 2.8) + TREE_RADIUS * 0.2;
      gifts.push({
        tree: new THREE.Vector3(Math.cos(angle) * radius, -TREE_HEIGHT / 2 + 0.3, Math.sin(angle) * radius),
        scatter: new THREE.Vector3((Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45),
        angle
      });
    }
    return gifts;
  }, []);

  const photoOrbitOffsets = useMemo(() => {
    return photos.map((_, i) => ({
      height: (i / Math.max(1, photos.length)) * TREE_HEIGHT - (TREE_HEIGHT / 2),
      phase: (i / Math.max(1, photos.length)) * Math.PI * 2,
      radiusOffset: Math.random() * 2.5,
      speedMult: 0.3 + Math.random() * 0.4
    }));
  }, [photos]);

  const glitterData = useMemo(() => {
    const positions = new Float32Array(GLITTER_COUNT * 3);
    const offsets = new Float32Array(GLITTER_COUNT);
    const speeds = new Float32Array(GLITTER_COUNT);
    for (let i = 0; i < GLITTER_COUNT; i++) {
      offsets[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.03 + Math.random() * 0.1;
      positions[i * 3] = (Math.random() - 0.5) * 50;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 50;
    }
    return { positions, offsets, speeds };
  }, []);

  const burstGeometryData = useMemo(() => {
    const velocities = new Float32Array(MAX_BURSTS * BURST_COUNT * 3);
    for (let i = 0; i < MAX_BURSTS * BURST_COUNT; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(0.2 + Math.random() * 0.2);
      velocities[i * 3] = dir.x;
      velocities[i * 3 + 1] = dir.y;
      velocities[i * 3 + 2] = dir.z;
    }
    return { velocities };
  }, []);

  const currentOrnPos = useMemo(() => ornamentData.map(() => new THREE.Vector3()), [ornamentData]);
  const currentGiftPos = useMemo(() => giftTargets.map(t => t.tree.clone()), [giftTargets]);

  // 处理点击背景产生粒子爆炸效果
  const handlePointerDown = useCallback((e: any) => {
    e.stopPropagation();
    if (appState === AppState.ZOOMED) {
      onPhotoClick(null); // 在缩放态点击背景则返回
      return;
    }
    
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    let point = new THREE.Vector3();
    if (intersects.length > 0 && intersects[0].object.name !== 'interaction_sphere') {
      point = intersects[0].point;
    } else {
      const vec = new THREE.Vector3(mouse.x, mouse.y, 0.5).unproject(camera);
      point = camera.position.clone().add(vec.sub(camera.position).normalize().multiplyScalar(20));
    }
    setActiveBursts(prev => [{ pos: point, startTime: performance.now(), id: Date.now() }, ...prev].slice(0, MAX_BURSTS));
  }, [camera, mouse, raycaster, scene, appState, onPhotoClick]);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // 1. 五角星360度旋转动画
    if (starRef.current) {
      starRef.current.rotation.y = time * 2.0; 
      // 放大态时，星星稍微变淡或上移
      const targetY = (appState === AppState.CLOSED) ? (TREE_HEIGHT / 2 + 1.8) : (TREE_HEIGHT / 2 + 5);
      starRef.current.position.y = THREE.MathUtils.lerp(starRef.current.position.y, targetY, 0.05);
    }

    // 2. 相机逻辑
    if (appState === AppState.SCATTERED && handData) {
      const targetRotY = handData.position.x * Math.PI * 0.2;
      const targetRotX = handData.position.y * Math.PI * 0.08;
      camera.position.x += (Math.sin(targetRotY) * 35 - camera.position.x) * 0.02;
      camera.position.z += (Math.cos(targetRotY) * 35 - camera.position.z) * 0.02;
      camera.position.y += (targetRotX * 5 + 4 - camera.position.y) * 0.02;
    } else if (appState === AppState.ZOOMED) {
      camera.position.lerp(new THREE.Vector3(0, 1.5, 30), 0.008);
    } else {
      camera.position.x += (Math.cos(time * 0.05) * 32 - camera.position.x) * 0.015;
      camera.position.z += (Math.sin(time * 0.05) * 32 - camera.position.z) * 0.015;
      camera.position.y += (Math.sin(time * 0.1) * 2 + 5 - camera.position.y) * 0.015;
    }
    camera.lookAt(0, 0, 0);

    // 3. 圣诞树粒子流（Ornaments）
    if (instancedMeshRef.current) {
      const isClosed = appState === AppState.CLOSED;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const data = ornamentData[i];
        let target: THREE.Vector3;
        
        if (isClosed) {
          const flowSpeed = 0.05 * data.speedFactor;
          const currentYPercent = (data.yOffset + time * flowSpeed) % 1.0;
          const yPos = currentYPercent * TREE_HEIGHT;
          const r = ((TREE_HEIGHT - yPos) / TREE_HEIGHT) * TREE_RADIUS;
          const heightTwist = yPos * 1.5;
          const angle = data.angleOffset + time * 0.6 + heightTwist;
          target = new THREE.Vector3(Math.cos(angle) * r, yPos - TREE_HEIGHT / 2, Math.sin(angle) * r);
        } else {
          // 散开态或放大态：背景保持漂浮
          const floatOffset = new THREE.Vector3(
            Math.sin(time * 0.5 + data.phase) * 2.5,
            Math.cos(time * 0.4 + data.phase) * 2.5,
            Math.sin(time * 0.6 + data.phase) * 2.5
          );
          target = data.scatterPos.clone().add(floatOffset);
        }

        const lerpFactor = isClosed ? 0.12 : 0.03;
        currentOrnPos[i].lerp(target, lerpFactor);
        
        tempObject.position.copy(currentOrnPos[i]);
        tempObject.rotation.set(time * 0.2, time * 0.2 + i, 0);
        tempObject.scale.setScalar(isClosed ? data.size : data.size * 2.2);
        tempObject.updateMatrix();
        instancedMeshRef.current.setMatrixAt(i, tempObject.matrix);
      }
      instancedMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. 彩色流向粒子（Colorful Orbiters）
    if (colorfulRef.current) {
      const posAttr = colorfulRef.current.geometry.attributes.position;
      const isClosed = appState === AppState.CLOSED;
      for (let i = 0; i < COLOR_PARTICLE_COUNT; i++) {
        const m = colorfulData.meta[i];
        let tX, tY, tZ;
        if (isClosed) {
          const flow = (m.yBase + time * 0.12 * m.speed) % 1.0;
          const yPos = flow * (TREE_HEIGHT + 2) - (TREE_HEIGHT / 2 + 1);
          const progress = (yPos + TREE_HEIGHT / 2) / TREE_HEIGHT;
          const r = ((1.0 - Math.min(1, progress)) * TREE_RADIUS) + m.radiusOffset + 1.2;
          const angle = time * 1.0 * m.speed + m.angleOffset + (yPos * 0.6);
          tX = Math.cos(angle) * r;
          tY = yPos;
          tZ = Math.sin(angle) * r;
        } else {
          tX = m.scatterPos.x + Math.sin(time * 0.6 + i) * 3;
          tY = m.scatterPos.y + Math.cos(time * 0.6 + i) * 3;
          tZ = m.scatterPos.z + Math.sin(time * 0.8 + i) * 3;
        }
        posAttr.setX(i, THREE.MathUtils.lerp(posAttr.getX(i), tX, 0.05));
        posAttr.setY(i, THREE.MathUtils.lerp(posAttr.getY(i), tY, 0.05));
        posAttr.setZ(i, THREE.MathUtils.lerp(posAttr.getZ(i), tZ, 0.05));
      }
      posAttr.needsUpdate = true;
    }

    // 5. 礼物盒定位
    if (giftMeshRef.current) {
      const isClosed = appState === AppState.CLOSED;
      for (let i = 0; i < GIFT_COUNT; i++) {
        const data = giftTargets[i];
        const target = isClosed ? data.tree : data.scatter;
        currentGiftPos[i].lerp(target, 0.04);
        tempObject.position.copy(currentGiftPos[i]);
        tempObject.rotation.set(0, data.angle + time * 0.1, 0);
        tempObject.scale.setScalar(isClosed ? 0.35 : 0.6);
        tempObject.updateMatrix();
        giftMeshRef.current.setMatrixAt(i, tempObject.matrix);
      }
      giftMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 6. 照片动画
    if (photoGroupRef.current) {
      photoGroupRef.current.children.forEach((child, idx) => {
        const photo = child as THREE.Mesh;
        const item = photos[idx];
        if (!item) return;

        const orbit = photoOrbitOffsets[idx];
        let tPos: THREE.Vector3, tScale: number;

        if (appState === AppState.ZOOMED && selectedPhotoId === item.id) {
          // 放大态单张照片
          const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          tPos = camera.position.clone().add(camDir.multiplyScalar(15));
          tScale = Math.min(viewport.width, viewport.height) * 0.85;
        } else if (appState === AppState.CLOSED) {
          // 合拢态围绕圣诞树
          const y = orbit.height + Math.sin(time * 0.3 + orbit.phase) * 1.5;
          const progress = (TREE_HEIGHT / 2 + y) / TREE_HEIGHT;
          const r = ((1.0 - progress) * TREE_RADIUS) + 6.0 + orbit.radiusOffset;
          const angle = time * 0.2 * orbit.speedMult + orbit.phase;
          tPos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
          tScale = 1.4;
        } else {
          // 散开态或非选中照片（ZOOMED下背景照片也散开）
          const scatterData = ornamentData[idx % ornamentData.length];
          tPos = scatterData.scatterPos.clone().multiplyScalar(1.15);
          tScale = (appState === AppState.ZOOMED) ? 0.05 : 3.8;
        }

        photo.position.lerp(tPos, 0.05);
        photo.scale.setScalar(THREE.MathUtils.lerp(photo.scale.x, tScale, 0.08));
        photo.lookAt(camera.position);
      });
    }

    // 7. 闪烁亮片
    if (glitterRef.current) {
      const posAttr = glitterRef.current.geometry.attributes.position;
      const isClosed = appState === AppState.CLOSED;
      for (let i = 0; i < GLITTER_COUNT; i++) {
        const offset = glitterData.offsets[i];
        const speed = glitterData.speeds[i];
        let tX, tY, tZ;
        if (isClosed) {
          const yPerc = (time * speed * 0.5 + offset) % 1.0;
          const y = yPerc * TREE_HEIGHT;
          const r = ((TREE_HEIGHT - y) / TREE_HEIGHT) * (TREE_RADIUS + 3.0) + 1.2;
          const angle = time * 0.3 + (y * 1.6) + offset;
          tX = Math.cos(angle) * r;
          tY = y - TREE_HEIGHT / 2;
          tZ = Math.sin(angle) * r;
        } else {
          tX = posAttr.getX(i) + Math.sin(time * 0.2 + offset) * 0.03;
          tY = posAttr.getY(i) + Math.cos(time * 0.25 + offset) * 0.03;
          tZ = posAttr.getZ(i) + Math.sin(time * 0.22 + offset) * 0.03;
        }
        posAttr.setX(i, THREE.MathUtils.lerp(posAttr.getX(i), tX, 0.04));
        posAttr.setY(i, THREE.MathUtils.lerp(posAttr.getY(i), tY, 0.04));
        posAttr.setZ(i, THREE.MathUtils.lerp(posAttr.getZ(i), tZ, 0.04));
      }
      posAttr.needsUpdate = true;
    }

    // 8. 交互爆炸
    if (burstRef.current) {
      const posAttr = burstRef.current.geometry.attributes.position;
      const now = performance.now();
      activeBursts.forEach((burst, bIdx) => {
        const age = (now - burst.startTime) / 1000;
        const offset = bIdx * BURST_COUNT;
        for (let i = 0; i < BURST_COUNT; i++) {
          const vIdx = (offset + i) * 3;
          if (age > 2.5) {
            posAttr.setXYZ(offset + i, 9999, 9999, 9999);
          } else {
            posAttr.setX(offset + i, burst.pos.x + burstGeometryData.velocities[vIdx] * age * 110);
            posAttr.setY(offset + i, burst.pos.y + burstGeometryData.velocities[vIdx + 1] * age * 110);
            posAttr.setZ(offset + i, burst.pos.z + burstGeometryData.velocities[vIdx + 2] * age * 110);
          }
        }
      });
      posAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <mesh name="interaction_sphere" visible={false} onPointerDown={handlePointerDown}>
        <sphereGeometry args={[120, 8, 8]} />
      </mesh>
      <color attach="background" args={[COLORS.BG_DARK]} />
      <fog attach="fog" args={[COLORS.BG_DARK, 35, 170]} />
      
      <ambientLight intensity={1.5} />
      <pointLight position={[50, 50, 50]} intensity={4} color={COLORS.METALLIC_GOLD} />
      <pointLight position={[-50, 30, -50]} intensity={2.5} color={COLORS.SILVER_WHITE} />
      <spotLight position={[0, 80, 0]} intensity={10} color={COLORS.XMAS_RED} angle={0.7} penumbra={1} />

      {/* 主圣诞树粒子 */}
      <instancedMesh ref={instancedMeshRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial metalness={1} roughness={0.1} color={COLORS.METALLIC_GOLD} />
      </instancedMesh>

      {/* 彩色流光粒子 */}
      <points ref={colorfulRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={COLOR_PARTICLE_COUNT} array={colorfulData.positions} itemSize={3} />
          <bufferAttribute attach="attributes-color" count={COLOR_PARTICLE_COUNT} array={colorfulData.colors} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.38} vertexColors transparent opacity={0.8} blending={THREE.AdditiveBlending} sizeAttenuation depthWrite={false} />
      </points>

      {/* 礼物盒 */}
      <instancedMesh ref={giftMeshRef} args={[undefined, undefined, GIFT_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.8, 0.8, 0.8]} />
        <meshStandardMaterial metalness={0.9} roughness={0.2} color={COLORS.XMAS_RED} />
      </instancedMesh>

      {/* 环境亮片 */}
      <points ref={glitterRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={GLITTER_COUNT} array={glitterData.positions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.32} color={COLORS.SILVER_WHITE} transparent opacity={0.4} blending={THREE.AdditiveBlending} sizeAttenuation depthWrite={false} />
      </points>

      {/* 交互爆炸 */}
      <points ref={burstRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={MAX_BURSTS * BURST_COUNT} array={new Float32Array(MAX_BURSTS * BURST_COUNT * 3)} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.35} color={COLORS.SILVER_WHITE} transparent opacity={0.6} blending={THREE.AdditiveBlending} sizeAttenuation depthWrite={false} />
      </points>

      {/* 照片云 */}
      <group ref={photoGroupRef}>
        {photos.map((p) => (
          <mesh 
            key={p.id} 
            onClick={(e) => { 
              e.stopPropagation(); 
              onPhotoClick(p.id);
            }} 
            onPointerOver={() => (document.body.style.cursor = 'pointer')} 
            onPointerOut={() => (document.body.style.cursor = 'default')}
          >
            <planeGeometry args={[1, 1]} />
            <PhotoMaterial url={p.url} />
          </mesh>
        ))}
      </group>

      <Stars radius={300} depth={150} count={40000} factor={24} saturation={1} fade speed={0.6} />
      <Sparkles count={2200} scale={65} size={14} speed={0.05} color={COLORS.SILVER_WHITE} noise={1} />
      
      {/* 旋转星 topper */}
      <Float speed={1.2} rotationIntensity={0.1} floatIntensity={0.8}>
        <mesh ref={starRef} position={[0, TREE_HEIGHT / 2 + 1.8, 0]}>
            <StarGeometry args={[0.26, 0.8, 5]} />
            <meshStandardMaterial emissive={COLORS.SILVER_WHITE} emissiveIntensity={5} color={COLORS.SILVER_WHITE} metalness={1} roughness={0} />
            <pointLight intensity={35} distance={55} color={COLORS.SILVER_WHITE} />
        </mesh>
      </Float>

      {/* 底部装饰圆盘 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -TREE_HEIGHT / 2 - 4.5, 0]}>
        <circleGeometry args={[45, 64]} />
        <meshStandardMaterial transparent opacity={0.5} color={COLORS.MATTE_GREEN} roughness={0} metalness={1} />
      </mesh>
    </>
  );
};

const StarGeometry: React.FC<{ args: [number, number, number] }> = ({ args: [inner, outer, pts] }) => {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    const angle = Math.PI / pts;
    for (let i = 0; i < 2 * pts; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const curr = i * angle;
      if (i === 0) s.moveTo(Math.cos(curr) * r, Math.sin(curr) * r);
      else s.lineTo(Math.cos(curr) * r, Math.sin(curr) * r);
    }
    s.closePath();
    return s;
  }, [inner, outer, pts]);
  return <extrudeGeometry args={[shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06 }]} />;
};

const PhotoMaterial: React.FC<{ url: string }> = ({ url }) => {
  const texture = useMemo(() => {
    const l = new THREE.TextureLoader();
    l.setCrossOrigin('anonymous');
    return l.load(url);
  }, [url]);
  return (
    <>
      <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent opacity={1} />
      <mesh position={[0, 0, -0.012]}>
        <planeGeometry args={[1.16, 1.16]} />
        <meshStandardMaterial color={COLORS.METALLIC_GOLD} metalness={1} roughness={0.1} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};

export default TreeVisuals;
