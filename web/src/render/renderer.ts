import { WebGLRenderer, WebGPUCoordinateSystem } from 'three'
import type { WebGPURenderer } from 'three/webgpu'

export type DistrictRenderer = WebGPURenderer | WebGLRenderer

export async function createRenderer(canvas: HTMLCanvasElement): Promise<DistrictRenderer> {
  const options = { antialias: true, alpha: true }
  const preferGPU = new URLSearchParams(location.search).get('renderer') !== 'webgl'
  if (preferGPU && window.isSecureContext && navigator.gpu) {
    try {
      const { WebGPURenderer } = await import('three/webgpu')
      const renderer = new WebGPURenderer({ ...options, canvas })
      // Three can also select its WebGL 2 backend if adapter/device acquisition fails.
      await renderer.init()
      canvas.dataset.renderer =
        renderer.coordinateSystem === WebGPUCoordinateSystem ? 'WebGPU' : 'WebGL 2'
      return renderer
    } catch (error) {
      console.warn('Could not initialize WebGPU, retrying WebGL 2', error)
      // A canvas that has already acquired a GPU context cannot switch context types.
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement
      canvas.replaceWith(fresh)
      canvas = fresh
    }
  }
  const renderer = new WebGLRenderer({ ...options, canvas })
  canvas.dataset.renderer = 'WebGL 2'
  return renderer
}

export function frameStats(renderer: DistrictRenderer) {
  const info = renderer.info.render
  return { calls: 'drawCalls' in info ? info.drawCalls : info.calls, triangles: info.triangles }
}
