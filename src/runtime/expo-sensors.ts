export interface AccelerometerMeasurement {
  x: number;
  y: number;
  z: number;
}

type Listener = (data: AccelerometerMeasurement) => void;

const listeners = new Set<Listener>();
let intervalMs = 100;
let lastEmit = 0;

function handleDeviceMotion(event: DeviceMotionEvent) {
  const now = performance.now();
  if (now - lastEmit < intervalMs) return;
  lastEmit = now;

  const acc = event.accelerationIncludingGravity ?? event.acceleration;
  if (!acc) return;
  const g = 9.81;
  const measurement: AccelerometerMeasurement = {
    x: (acc.x ?? 0) / g,
    y: (acc.y ?? 0) / g,
    z: (acc.z ?? 0) / g,
  };
  listeners.forEach((cb) => cb(measurement));
}

export const Accelerometer = {
  setUpdateInterval(ms: number) {
    intervalMs = Math.max(16, ms);
  },

  addListener(listener: Listener) {
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.addEventListener('devicemotion', handleDeviceMotion);
    }
    listeners.add(listener);
    return {
      remove: () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== 'undefined') {
          window.removeEventListener('devicemotion', handleDeviceMotion);
        }
      },
    };
  },

  async isAvailableAsync(): Promise<boolean> {
    return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  },
};
