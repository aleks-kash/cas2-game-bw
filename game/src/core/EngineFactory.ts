import { Engine } from '@babylonjs/core/Engines/engine';

/**
 * Creates a Babylon.js Engine tuned for stable frame times on laptop GPUs.
 */
export class EngineFactory {
  public static createEngine(o_canvas: HTMLCanvasElement): Engine {
    const o_engine = new Engine(o_canvas, false, {
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: false,
      adaptToDeviceRatio: false,
      doNotHandleContextLost: true,
    });

    // Keep internal render buffer at 1x CSS pixels so high-DPI laptops stay fast.
    o_engine.setHardwareScalingLevel(1);
    return o_engine;
  }
}

