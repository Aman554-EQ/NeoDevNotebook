"use client"

import { useMemo } from "react"
import { Line } from "@react-three/drei"
import { DoubleSide, PlaneGeometry } from "three"
import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { bowl } from "../model"
import { Arrow3D } from "../three/arrow"
import { SURFACE_FRAMES } from "./model"

/** Height scale so the bowl fits the view; x → three x, y → three −z, f → three y. */
const H = 0.32
const at = (x: number, y: number, lift = 0): [number, number, number] => [
  x,
  bowl(x, y) * H + lift,
  -y,
]

function useBowlGeometry() {
  return useMemo(() => {
    // x in [−2, 2], y in [−1.1, 1.1]: the whole bowl, rim included, fits the frame.
    const g = new PlaneGeometry(4, 2.2, 40, 22)
    g.rotateX(-Math.PI / 2) // plane in x/z
    const pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = -pos.getZ(i)
      pos.setY(i, bowl(x, y) * H)
    }
    g.computeVertexNormals()
    return g
  }, [])
}

export default function SurfaceScene3D() {
  const { step } = useViz()
  const f = SURFACE_FRAMES[step]!
  const c = useThemeColors()
  const geometry = useBowlGeometry()
  const tone = { x: c.accent, y: c.medium, grad: c.hard, down: c.easy }
  const [px, py] = f.point
  return (
    <SceneStage
      code={f.readout}
      camera={[3.6, 3.4, 4.6]}
      fit={{ width: 5, height: 3.6, center: [0, 1.1] }}
      height="h-72 sm:h-80"
    >
      {/* The accent at low opacity reads as a tinted glass bowl in both themes. */}
      <mesh geometry={geometry}>
        <meshStandardMaterial color={c.accent} transparent opacity={0.28} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={c.accent} wireframe transparent opacity={0.35} />
      </mesh>
      {f.path && f.path.length > 1 && (
        <Line points={f.path.map((p) => at(p.x, p.y, 0.04))} color={c.easy} lineWidth={3} />
      )}
      {f.path?.map((p, i) => (
        <mesh key={i} position={at(p.x, p.y, 0.04)}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshStandardMaterial color={c.easy} />
        </mesh>
      ))}
      <mesh position={at(px, py, 0.1)}>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color={c.hard} />
      </mesh>
      {f.arrows.map((a, i) => {
        // Arrows lie flat at the point's height (directions in the input plane), scaled to fit.
        const len = Math.hypot(a.dir[0], a.dir[1])
        const k = 0.9 / Math.max(len, 1e-9)
        const base = at(px, py, 0.1)
        return (
          <Arrow3D
            key={i}
            from={base}
            to={[base[0] + a.dir[0] * k, base[1], base[2] - a.dir[1] * k]}
            color={tone[a.tone]}
            width={4}
          />
        )
      })}
    </SceneStage>
  )
}
