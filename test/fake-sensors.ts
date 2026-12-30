type Listener = (reading: unknown) => void;

function createFakeSensor() {
  const listeners = new Set<Listener>();
  let available = true;

  return {
    isAvailableAsync: () => Promise.resolve(available),
    setUpdateInterval: jest.fn(),
    addListener: (listener: Listener) => {
      listeners.add(listener);

      return { remove: () => listeners.delete(listener) };
    },
    emit: (reading: unknown) => listeners.forEach((listener) => listener(reading)),
    listening: () => listeners.size > 0,
    setAvailable: (value: boolean) => {
      available = value;
    },
  };
}

export const Accelerometer = createFakeSensor();
export const DeviceMotion = createFakeSensor();
export const Magnetometer = createFakeSensor();
