// Which cameras the reader offers, from the labels Android gives ("camera 0, facing back"). Pure, tested in Node.

/**
 * Main back camera first: Android numbers it lowest, and it is the one that focuses up close.
 * `facingMode: environment` may open the ultra wide instead, which has fixed focus on the S20 FE.
 * Extra front entries are the same sensor with another crop, so only one stays.
 */
export function listCameras(devices) {
  const found = devices.filter((device) => device.kind === 'videoinput' && device.label).map((device) => ({
    id: device.deviceId, label: device.label, number: Number(/\d+/.exec(device.label)?.[0] ?? 99), front: /front/i.test(device.label),
  })).sort((a, b) => a.number - b.number);
  const backs = found.filter((camera) => !camera.front).map((camera, index) => ({ ...camera, name: index === 0 ? 'Principal' : `Traseira ${index + 1}` }));

  return [...backs, ...found.filter((camera) => camera.front).slice(0, 1).map((camera) => ({ ...camera, name: 'Frontal' }))];
}

/** Opens the chosen camera and remembers the choice. One instance per tool. */
export class CameraPicker {
  constructor(load, store) {
    Object.assign(this, { load, store, cameras: [], track: null });
  }

  get current() {
    return this.cameras.find((camera) => camera.label === this.track?.label) || null;
  }

  async open(size) {
    const get = (video) => navigator.mediaDevices.getUserMedia({ video: { ...video, ...size } });
    const wanted = () => this.cameras.find((camera) => camera.label === this.load()) || this.cameras[0];
    let stream = await get(wanted() ? { deviceId: { exact: wanted().id } } : { facingMode: 'environment' });
    if (this.cameras.length === 0) {
      // The names only come after a camera has been opened once.
      this.cameras = listCameras(await navigator.mediaDevices.enumerateDevices());
      if (wanted() && wanted().label !== stream.getVideoTracks()[0].label) {
        stream.getTracks().forEach((track) => track.stop());
        stream = await get({ deviceId: { exact: wanted().id } });
      }
    }
    [this.track] = stream.getVideoTracks();

    return stream;
  }

  chooseNext() {
    const at = this.cameras.findIndex((camera) => camera === this.current);
    this.store(this.cameras[(at + 1) % this.cameras.length].label);
  }
}

/** Picture area with its own loading sign: the WebView shows a stretched play icon until the first frame. */
export function cameraView(h, ...extra) {
  const video = h('video', { autoplay: true, playsinline: true });
  video.muted = true;
  const box = h('div', { class: 'scanner' }, video, h('div', { class: 'camera-wait', role: 'status', 'aria-label': 'Abrindo a câmera' }), ...extra);
  const state = (name) => { box.dataset.camera = name; };
  video.addEventListener('playing', () => state('live'));

  return {
    box, video, state,
    show(stream, mirrored) {
      video.classList.toggle('mirrored', mirrored);
      video.srcObject = stream;
    },
  };
}
