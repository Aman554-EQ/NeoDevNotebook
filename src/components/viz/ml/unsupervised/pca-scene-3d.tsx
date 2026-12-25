"use client"

import { DoubleSide } from "three"
import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { Arrow3D } from "../three/arrow"
import { CLOUD, PCA, PCA_FRAMES, PROJECTED } from "./pca-frames"

/** Data coordinates (x, y, z) → three.js (x, z, −y) so the long axis lies roughly across the view. */
const toThree = (p: number[]): [number, number, number] => [p[0]!, p[2]!, -p[1]!]

export default function PcaScene3D() {
  const { step } = useViz()
  const f = PCA_FRAMES[step]!
  const c = useThemeColors()
  const tones = [c.accent, c.easy, c.hard]
  const pts = f.project ? PROJECTED : CLOUD
  const m = PCA.mean
  // Plane through the mean spanned by PC1 and PC2, as a quad.
  const corner = (a: number, b: number) =>
    toThree([0, 1, 2].map((j) => m[j]! + a * PCA.eig[0]!.vector[j]! + b * PCA.eig[1]!.vector[j]!))
  return (
    <SceneStage
      code={f.readout}
      camera={[-1.6, 4.2, 3.2]}
      fit={{ width: 7, height: 6.4 }}
      height="h-72 sm:h-80"
    >
      {pts.map((p, i) => (
        <mesh key={i} position={toThree(p)}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial color={c.ink} />
        </mesh>
      ))}
      {PCA.eig.slice(0, f.axes).map((e, k) => {
        const len = 2.4 * Math.sqrt(e.value) + 0.3
        return (
          <Arrow3D
            key={k}
            from={toThree(m)}
            to={toThree([0, 1, 2].map((j) => m[j]! + len * e.vector[j]!))}
            color={tones[k]!}
            width={4}
          />
        )
      })}
      {f.project && (
        <mesh>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[
                new Float32Array([
                  ...corner(-3, -1.4),
                  ...corner(3, -1.4),
                  ...corner(3, 1.4),
                  ...corner(-3, -1.4),
                  ...corner(3, 1.4),
                  ...corner(-3, 1.4),
                ]),
                3,
              ]}
            />
          </bufferGeometry>
          <meshBasicMaterial color={c.accent} transparent opacity={0.15} side={DoubleSide} />
        </mesh>
      )}
    </SceneStage>
  )
}
