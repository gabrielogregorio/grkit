// Camera shared by the code reader and the Morse receiver.
import { listCameras, type Camera } from './camera-list.ts';
import { h } from './ui.ts';

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function trackOf(stream: MediaStream | null): MediaStreamTrack | null {
  return stream?.getVideoTracks()[0] ?? null;
}

/** Opens the chosen camera and remembers the choice. One instance per tool. */
export class CameraPicker {
  cameras: readonly Camera[] = [];
  track: MediaStreamTrack | null = null;
  private readonly load: () => string;
  private readonly store: (label: string) => void;

  constructor(load: () => string, store: (label: string) => void) {
    this.load = load;
    this.store = store;
  }

  get current(): Camera | null {
    return this.cameras.find((camera) => camera.label === this.track?.label) ?? null;
  }

  private get wanted(): Camera | undefined {
    return this.cameras.find((camera) => camera.label === this.load()) ?? this.cameras[0];
  }

  async open(size: MediaTrackConstraints): Promise<MediaStream> {
    const get = (video: MediaTrackConstraints): Promise<MediaStream> =>
      navigator.mediaDevices.getUserMedia({ video: { ...video, ...size } });
    const known = this.wanted;
    let stream = await get(known ? { deviceId: { exact: known.id } } : { facingMode: 'environment' });
    if (!known) {
      // The names only come after a camera has been opened once.
      this.cameras = listCameras(await navigator.mediaDevices.enumerateDevices());
      const { wanted } = this;
      if (wanted && wanted.label !== trackOf(stream)?.label) {
        stopStream(stream);
        stream = await get({ deviceId: { exact: wanted.id } });
      }
    }
    this.track = trackOf(stream);

    return stream;
  }

  chooseNext(): void {
    const position = this.cameras.findIndex((camera) => camera === this.current);
    const next = this.cameras[(position + 1) % this.cameras.length];
    if (next) {
      this.store(next.label);
    }
  }
}

export interface CameraView {
  readonly box: HTMLElement;
  readonly video: HTMLVideoElement;
  readonly state: (name: 'off' | 'opening' | 'live') => void;
  readonly show: (stream: MediaStream, mirrored: boolean) => void;
}

/** Picture area with its own loading sign: the WebView shows a stretched play icon until the first frame. */
export function cameraView(...extra: readonly HTMLElement[]): CameraView {
  const video = h('video', { autoplay: true, playsinline: true });
  video.muted = true;
  const wait = h('div', { class: 'camera-wait', role: 'status', 'aria-label': 'Abrindo a câmera' });
  const box = h('div', { class: 'scanner' }, video, wait, ...extra);
  const state: CameraView['state'] = (name) => {
    box.dataset.camera = name;
  };
  video.addEventListener('playing', () => state('live'));

  return {
    box,
    video,
    state,
    show: (stream, mirrored) => {
      video.classList.toggle('mirrored', mirrored);
      video.srcObject = stream;
    },
  };
}
