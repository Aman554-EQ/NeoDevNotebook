"use client"

import { Line } from "@react-three/drei"
import { NameTag3D, SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { Arrow3D } from "../three/arrow"
import { EMBED_FRAMES } from "./embedding-frames"
import { EMBED_3D, LABEL_BELOW, PEOPLE } from "./model"

/** PCA coordinates are about ±0.7; scale them up to a comfortable scene size. */
const S = 3.2
const at = (w: string): [number, number, number] => {
  const [x, y, z] = EMBED_3D[w]!
  return [x * S, y * S, z * S]
}

export default function EmbeddingScene3D() {
  const { step } = useViz()
  const f = EMBED_FRAMES[step]!
  const c = useThemeColors()
  return (
    <SceneStage
      code={f.readout}
      camera={[2.5, 1.8, 6]}
      fit={{ width: 5.2, height: 4.2, center: [0, 0] }}
      height="h-72 sm:h-80"
    >
      {(
        [
          [
            [-2.2, 0, 0],
            [2.2, 0, 0],
          ],
          [
            [0, -2.2, 0],
            [0, 2.2, 0],
          ],
          [
            [0, 0, -2.2],
            [0, 0, 2.2],
          ],
        ] as [number, number, number][][]
      ).map((pts, i) => (
        <Line key={i} points={pts} color={c.rule} lineWidth={1} />
      ))}
      {Object.keys(EMBED_3D).map((w) => {
        const group = PEOPLE.includes(w) ? "people" : "places"
        const lit = f.groups.includes(group)
        return (
          <group key={w} position={at(w)}>
            <mesh>
              <sphereGeometry args={[0.09, 16, 16]} />
              <meshStandardMaterial
                color={group === "people" ? c.accent : c.medium}
                transparent={!lit}
                opacity={lit ? 1 : 0.25}
              />
            </mesh>
            {lit && (
              <group position={[0, LABEL_BELOW.includes(w) ? -0.28 : 0.28, 0]}>
                <NameTag3D text={w} colors={c} scale={0.42} />
              </group>
            )}
          </group>
        )
      })}
      {f.arrows.map(([a, b]) => (
        <Arrow3D key={`${a}-${b}`} from={at(a)} to={at(b)} color={c.easy} width={2.5} />
      ))}
    </SceneStage>
  )
}
