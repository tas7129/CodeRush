import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Edges, Environment, Lightformer, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { cx } from '../../components/ui'

const GAP = 3.1 // world units between cube centres

/* cyan -> violet -> pink prism gradient used inside gap semesters (reference image) */
let _prism
function prismTexture() {
  if (_prism) return _prism
  const c = document.createElement('canvas'); c.width = 256; c.height = 8
  const g = c.getContext('2d').createLinearGradient(0, 0, 256, 0)
  g.addColorStop(0, '#2fe6ff'); g.addColorStop(0.45, '#a78bfa'); g.addColorStop(0.75, '#ff5fa2'); g.addColorStop(1, '#ff9e6b')
  const ctx = c.getContext('2d'); ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 8)
  _prism = new THREE.CanvasTexture(c); _prism.colorSpace = THREE.SRGBColorSpace
  return _prism
}

export function summaryText(s) {
  const parts = []
  if (s.gaps) parts.push(`${s.gaps} to prove`)
  if (s.awaiting) parts.push(`${s.awaiting} sent`)
  if (s.verified) parts.push(`${s.verified} proven`)
  if (!parts.length) parts.push(s.requirements ? 'All proven' : 'No skills here')
  return parts.join(' · ')
}

/* One glass semester cube */
function Cube({ s, index, current, hovered, setHovered, onOpen, reduced, launching }) {
  const g = useRef()
  const core = useRef()
  const isHover = hovered === index
  const hasGap = s.gaps > 0
  const future = s.semester > current
  useFrame((st, dt) => {
    const k = reduced ? 1 : 1 - Math.pow(0.0015, dt)
    const target = isHover || launching === index ? 1 : 0
    const gg = g.current
    gg.position.y = THREE.MathUtils.lerp(gg.position.y, target * 0.42, k)
    gg.rotation.y = THREE.MathUtils.lerp(gg.rotation.y, target * 0.42 + (reduced ? 0 : Math.sin(st.clock.elapsedTime * 0.35 + index) * 0.04), k)
    gg.rotation.x = THREE.MathUtils.lerp(gg.rotation.x, target * -0.08, k)
    const sc = launching === index ? 1.35 : 1 + target * 0.09
    gg.scale.setScalar(THREE.MathUtils.lerp(gg.scale.x, sc, k))
    if (core.current && !reduced) core.current.rotation.y += dt * 0.4
  })
  const edge = hasGap ? '#ff7da8' : s.verified ? '#55D6A5' : '#56D9F5'
  return (
    <group position={[index * GAP, 0, 0]}>
      <group ref={g}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(index); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onOpen(index) }}>
        {/* glass body: layered translucent shells + bright edges read as crystal on any GPU (no transmission pass) */}
        <RoundedBox args={[2.2, 1.35, 2.2]} radius={0.1} smoothness={4}>
          <meshPhysicalMaterial color={hasGap ? '#ffd1e4' : '#d9f6ff'} transparent opacity={future ? 0.16 : 0.24} roughness={0.02} metalness={0.1}
            clearcoat={1} clearcoatRoughness={0.05} iridescence={1} iridescenceIOR={1.6} envMapIntensity={2.2} depthWrite={false} side={THREE.DoubleSide} />
          <Edges threshold={15} color={edge} />
        </RoundedBox>
        <RoundedBox args={[1.96, 1.11, 1.96]} radius={0.08} smoothness={2}>
          <meshPhysicalMaterial color={hasGap ? '#ff8fbf' : '#8fe6ff'} transparent opacity={0.08} roughness={0} envMapIntensity={3} depthWrite={false} side={THREE.BackSide} />
        </RoundedBox>
        {hasGap && (
          <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 4, 0]}>
            <planeGeometry args={[2.6, 1.15]} />
            <meshBasicMaterial transparent opacity={isHover ? 0.5 : 0.32} depthWrite={false} side={THREE.DoubleSide} toneMapped={false}
              map={prismTexture()} blending={THREE.AdditiveBlending} />
          </mesh>
        )}
        {/* inner light: warm prism for gaps, cool for covered */}
        <mesh ref={core} scale={hasGap ? 0.62 : 0.42}>
          <octahedronGeometry args={[0.7, 0]} />
          <meshBasicMaterial color={hasGap ? '#ff5fa2' : s.verified ? '#55D6A5' : '#56D9F5'} transparent opacity={isHover ? 0.85 : 0.55} toneMapped={false} />
        </mesh>
        {s.semester === current && (
          <mesh position={[0, -0.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.55, 1.62, 64]} />
            <meshBasicMaterial color="#56D9F5" toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/* Flowing light streams / comets on both sides of the path */
function Streams({ length, reduced }) {
  const count = 260
  const ref = useRef()
  const data = useMemo(() => {
    const pos = new Float32Array(count * 3), speed = new Float32Array(count), col = new Float32Array(count * 3)
    const c1 = new THREE.Color('#56D9F5'), c2 = new THREE.Color('#A78BFA'), c3 = new THREE.Color('#ffffff')
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1
      pos[i * 3] = Math.random() * (length + 12) - 6
      pos[i * 3 + 1] = (Math.random() - 0.3) * 1.6
      pos[i * 3 + 2] = side * (2.4 + Math.random() * 2.2)
      speed[i] = 0.6 + Math.random() * 2.2
      const c = [c1, c2, c3][i % 3]
      col.set([c.r, c.g, c.b], i * 3)
    }
    return { pos, speed, col }
  }, [length])
  useFrame((_, dt) => {
    if (reduced || !ref.current) return
    const p = ref.current.geometry.attributes.position
    for (let i = 0; i < count; i++) {
      let x = p.array[i * 3] + data.speed[i] * dt
      if (x > length + 6) x = -6
      p.array[i * 3] = x
    }
    p.needsUpdate = true
  })
  return (
    <>
      <points ref={ref}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
          <bufferAttribute attach="attributes-color" args={[data.col, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.07} vertexColors transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
      {[-2.2, 2.2].map((z) => (
        <mesh key={z} position={[length / 2, -0.7, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[length + 14, 0.05]} />
          <meshBasicMaterial color="#56D9F5" transparent opacity={0.35} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[length / 2, -0.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length + 4, 0.025]} />
        <meshBasicMaterial color="#A78BFA" transparent opacity={0.5} toneMapped={false} />
      </mesh>
    </>
  )
}

/* Camera follows a (fractional) position along the row, so scrolling glides between semesters */
function Rig({ pos, visible }) {
  const { camera, size } = useThree()
  useFrame((_, dt) => {
    const centre = (pos + (visible - 1) / 2) * GAP
    const span = visible * GAP + 0.6
    const fov = (camera.fov * Math.PI) / 180
    const dist = Math.max(7, (span / 2) / (Math.tan(fov / 2) * (size.width / size.height)))
    const tilt = 0.26
    const k = 1 - Math.pow(0.0008, dt)
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, centre, k)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, dist * Math.cos(tilt) + 1.1, k)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, dist * Math.sin(tilt), k)
    camera.lookAt(camera.position.x, -0.1, 0)
  })
  return null
}

/* Keeps each HTML label under its crystal by projecting the crystal's position every frame */
function LabelSync({ refs, count }) {
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    for (let i = 0; i < count; i++) {
      const el = refs.current[i]
      if (!el) continue
      v.set(i * GAP, -1.05, 1.1).project(camera)
      const x = ((v.x + 1) / 2) * size.width, y = ((1 - v.y) / 2) * size.height
      el.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`
      el.style.visibility = x < -100 || x > size.width + 100 ? 'hidden' : 'visible'
    }
  })
  return null
}

export default function CrystalRoadmap({ semesters, current, onOpen, reduced, sound, visible }) {
  const max = Math.max(0, semesters.length - visible)
  const clamp = (x) => Math.max(0, Math.min(max, x))
  const [pos, setPos] = useState(() => clamp(current - 1 - (visible - 1) / 2))
  const [hovered, setHovered] = useState(null)
  const [launching, setLaunching] = useState(null)
  const box = useRef(null)
  const labels = useRef([])
  const drag = useRef(null)
  const moved = useRef(0)
  const snapTimer = useRef(null)
  useEffect(() => { setPos((p) => clamp(p)) }, [max]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (hovered !== null && sound.on) sound.crystal() }, [hovered]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Wheel and trackpad: both vertical and horizontal scrolling move along the timeline. The listener is
     non-passive so it can stop the page from scrolling and stop horizontal swipes from going back/forward. */
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e) => {
      e.preventDefault()
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      setPos((p) => clamp(p + d / 220))
      clearTimeout(snapTimer.current)
      snapTimer.current = setTimeout(() => setPos((p) => clamp(Math.round(p))), 180)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [max]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = (i) => {
    if (launching !== null || moved.current > 8) return
    setLaunching(i)
    if (sound.on) sound.whoosh()
    setTimeout(() => onOpen(semesters[i].semester), reduced ? 0 : 520)
  }
  const step = (d) => setPos((p) => clamp(Math.round(p) + d))
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  }
  const pxPerCube = () => (box.current?.clientWidth || 1000) / visible
  return (
    <div ref={box} className="relative h-full select-none overflow-hidden outline-none" tabIndex={-1} onKeyDown={onKey}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, p: pos }; moved.current = 0 }}
      onPointerMove={(e) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; moved.current = Math.abs(dx); if (moved.current > 4) setPos(clamp(drag.current.p - dx / pxPerCube())) }}
      onPointerUp={() => { if (drag.current && moved.current > 4) setPos((p) => clamp(Math.round(p))); drag.current = null; setTimeout(() => { moved.current = 0 }, 0) }}
      onPointerLeave={() => { if (drag.current) setPos((p) => clamp(Math.round(p))); drag.current = null }}>
      <Canvas camera={{ position: [4.5, 3, 14], fov: 36 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.35} />
        <directionalLight position={[5, 8, 6]} intensity={1.4} />
        <pointLight position={[0, 2, 4]} intensity={30} color="#56D9F5" distance={14} />
        <Suspense fallback={null}>
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={3} color="#9fe8ff" position={[0, 5, -6]} scale={[20, 4, 1]} />
            <Lightformer form="rect" intensity={2} color="#c4b5fd" position={[-8, 2, 4]} scale={[6, 6, 1]} />
            <Lightformer form="ring" intensity={2.5} color="#ff9ec4" position={[8, 3, 2]} scale={4} />
          </Environment>
        </Suspense>
        <Streams length={(semesters.length - 1) * GAP} reduced={reduced} />
        {semesters.map((s, i) => (
          <Cube key={s.semester} s={s} index={i} current={current} hovered={hovered} setHovered={setHovered}
            onOpen={open} reduced={reduced} launching={launching} />
        ))}
        <Rig pos={pos} visible={visible} />
        <LabelSync refs={labels} count={semesters.length} />
      </Canvas>

      {/* one real button per crystal, kept under it by LabelSync */}
      {semesters.map((s, i) => (
        <button key={s.semester} ref={(el) => { labels.current[i] = el }} onClick={() => open(i)}
          onFocus={() => { setHovered(i); setPos((p) => (i < p ? clamp(i) : i > p + visible - 1 ? clamp(i - visible + 1) : p)) }}
          onBlur={() => setHovered(null)} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
          aria-label={`Open the Semester ${s.semester} roadmap: ${summaryText(s)}${s.semester === current ? ' (current semester)' : ''}`}
          className={cx('absolute left-0 top-0 w-[168px] rounded-xl border px-3 py-2 text-center backdrop-blur transition-colors',
            hovered === i ? 'border-accent-cyan/80 bg-[#0b1830ee]' : 'border-white/10 bg-[#060c18cc]')}
          style={{ visibility: 'hidden' }}>
          <span className="block font-display text-[17px] font-semibold text-text-primary">Semester {s.semester}</span>
          <span className={cx('block text-[11px] font-medium', s.semester === current ? 'text-accent-cyan' : 'text-text-muted')}>
            {s.semester === 7 ? 'Specialisation' : `Year ${Math.ceil(s.semester / 2)}`} · {s.semester < current ? 'Done' : s.semester === current ? 'You are here' : 'Upcoming'}
          </span>
          <span className={cx('mt-0.5 block text-[12px]', s.gaps ? 'text-[#ff9ec4]' : 'text-success')}>{s.gaps ? `${s.gaps} skill${s.gaps > 1 ? 's' : ''} to prove` : s.requirements ? 'All proven ✓' : 'No skills'}</span>
        </button>
      ))}

      {launching !== null && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
          <div className={cx('h-40 w-40 rounded-full', reduced ? 'opacity-0' : 'big-bang')}
            style={{ background: 'radial-gradient(circle, #ffffff 0%, #9fe8ff 25%, #a78bfa 50%, transparent 70%)' }} />
        </div>
      )}

      {/* side arrows */}
      <button onClick={() => step(-1)} disabled={pos <= 0.01} aria-label="Earlier semesters"
        className="absolute left-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-[#060c18cc] text-xl text-text-primary backdrop-blur hover:border-accent-cyan disabled:opacity-25">‹</button>
      <button onClick={() => step(1)} disabled={pos >= max - 0.01} aria-label="Later semesters"
        className="absolute right-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-[#060c18cc] text-xl text-text-primary backdrop-blur hover:border-accent-cyan disabled:opacity-25">›</button>

      {/* position indicator: click to jump */}
      <div className="absolute inset-x-0 bottom-5 flex justify-center gap-1.5" role="group" aria-label="Semesters">
        {semesters.map((s, i) => {
          const inView = i >= Math.round(pos) && i < Math.round(pos) + visible
          return <button key={s.semester} onClick={() => setPos(clamp(i - (visible - 1) / 2))} aria-label={`Show Semester ${s.semester}`}
            className={cx('h-2 rounded-full transition-all', inView ? 'w-8 bg-accent-cyan' : 'w-4 bg-white/20 hover:bg-white/40', s.semester === current && !inView && 'bg-accent-cyan/50')} />
        })}
      </div>
    </div>
  )
}
