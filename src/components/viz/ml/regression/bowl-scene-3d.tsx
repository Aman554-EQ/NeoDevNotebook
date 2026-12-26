"use client"

import { useMemo } from "react"
import { Line } from "@react-three/drei"
import { DoubleSide, PlaneGeometry } from "three"
import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { cost, HOUSES } from "./model"
import { DOMAIN, visible, type BowlFrame } from "./cost-bowl"

/** w → three x, b → three −z, J → three y (scaled so the bowl's rim is about 2 units high). */
const H = 0.13
const W0 = (DOMAIN.w[0] + DOMAIN.w[1]) / 2
const B0 = (DOMAIN.b[0] + DOMAIN.b[1]) / 2
const SPAN_W = DOMAIN.w[1] - DOMAIN.w[0]
const SPAN_B = DOMAIN.b[1] - DOMAIN.b[0]
const at = (w: number, b: number, lift = 0): [number, number, number] => [
  w - W0,
  cost(HOUSES, w, b) * H + lift,
  -(b - B0),
]

function useBowl() {
  return useMemo(() => {
    const g = new PlaneGeometry(SPAN_W, SPAN_B, 44, 44)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const w = pos.getX(i) + W0
      const b = -pos.getZ(i) + B0
      pos.setY(i, cost(HOUSES, w, b) * H)
    }
    g.computeVertexNormals()
    return g
  }, [])
}

export default function BowlScene3D({ frames }: { frames: BowlFrame[] }) {
  const { step } = useViz()
  const f = frames[step]!
  const c = useThemeColors()
  const geometry = useBowl()
  const tone = { accent: c.accent, easy: c.easy, medium: c.medium, hard: c.hard }
  return (
    <SceneStage
      code={f.readout}
      camera={[4.2, 4.4, 5.2]}
      fit={{ width: 5.4, height: 3.6, center: [0, 0.9] }}
      height="h-72 sm:h-80"
    >
      <mesh geometry={geometry}>
        <meshStandardMaterial color={c.accent} transparent opacity={0.25} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={c.accent} wireframe transparent opacity={0.3} />
      </mesh>
      {f.paths.map((p, i) => {
        const pts = visible(p.points).map((q) => at(q.w, q.b, 0.05))
        return pts.length > 1 ? (
          <Line key={i} points={pts} color={tone[p.tone]} lineWidth={3} />
        ) : null
      })}
      <mesh position={at(f.point.w, f.point.b, 0.1)}>
        <sphereGeometry args={[0.13, 24, 24]} />
        <meshStandardMaterial color={c.hard} />
      </mesh>
    </SceneStage>
  )
}
