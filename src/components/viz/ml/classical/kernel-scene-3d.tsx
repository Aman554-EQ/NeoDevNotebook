"use client"

import { useMemo } from "react"
import { DoubleSide } from "three"
import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { KERNEL_FRAMES, KERNEL_PLANE, KERNEL_POINTS } from "./kernel-frames"

/** x → three x, y → three −z, the lifted feature x² + y² → three y (scaled by `lift`). */
export default function KernelScene3D() {
  const { step } = useViz()
  const f = KERNEL_FRAMES[step]!
  const c = useThemeColors()
  const H = 1.1
  const ring = useMemo(() => {
    const r = Math.sqrt(KERNEL_PLANE)
    return Array.from({ length: 65 }, (_, i) => {
      const t = (i / 64) * 2 * Math.PI
      return [r * Math.cos(t), 0.01, -r * Math.sin(t)] as [number, number, number]
    })
  }, [])
  return (
    <SceneStage
      code={f.readout}
      camera={[3.4, 3.0, 4.2]}
      fit={{ width: 4.2, height: 3.4, center: [0, 1] }}
      height="h-72 sm:h-80"
    >
      <gridHelper args={[3.6, 12, c.rule, c.rule]} />
      {KERNEL_POINTS.map((p, i) => (
        <mesh key={i} position={[p.x, p.z * H * f.lift, -p.y]}>
          {p.label === 1 ? (
            <sphereGeometry args={[0.07, 14, 14]} />
          ) : (
            <boxGeometry args={[0.11, 0.11, 0.11]} />
          )}
          <meshStandardMaterial color={p.label === 1 ? c.accent : c.hard} />
        </mesh>
      ))}
      {f.plane && (
        <mesh position={[0, KERNEL_PLANE * H, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.4, 3.4]} />
          <meshStandardMaterial color={c.easy} transparent opacity={0.3} side={DoubleSide} />
        </mesh>
      )}
      {f.circle &&
        ring.slice(1).map((pt, i) => (
          <mesh key={`c${i}`} position={pt}>
            <sphereGeometry args={[0.025, 6, 6]} />
            <meshBasicMaterial color={c.ink} />
          </mesh>
        ))}
    </SceneStage>
  )
}
