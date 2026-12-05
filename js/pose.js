// Body tracking: camera + MediaPipe Pose Landmarker, with One-Euro smoothing.
// Landmarks come out in video pixels, already mirrored when `mirror` is true.
import { FilesetResolver, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODELS = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
};

class LowPass {
  constructor() { this.y = null; }
  f(x, a) { this.y = this.y === null ? x : a * x + (1 - a) * this.y; return this.y; }
}

// One-Euro filter: smooth when still, responsive when moving fast.
class OneEuro {
  constructor(minCutoff = 1.8, beta = 0.035, dCutoff = 1.2) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.reset();
  }
  reset() { this.x = new LowPass(); this.dx = new LowPass(); this.t = null; }
  alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(v, t) {
    if (this.t === null) { this.t = t; this.dx.f(0, 1); return this.x.f(v, 1); }
    const dt = Math.max(1e-3, t - this.t); this.t = t;
    const d = (v - this.x.y) / dt;
    const ed = this.dx.f(d, this.alpha(this.dCutoff, dt));
    return this.x.f(v, this.alpha(this.minCutoff + this.beta * Math.abs(ed), dt));
  }
}

export class PoseTracker {
  constructor(video) {
    this.video = video;
    this.landmarker = null;
    this.model = null;
    this.stream = null;
    this.mirror = true;
    this.lastVT = -1;
    this.lastTs = 0;
    this.lastMs = 0;
    this.filters = Array.from({ length: 33 }, () => ({ x: new OneEuro(), y: new OneEuro() }));
    this.out = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  }

  async load(model = 'lite') {
    if (this.landmarker && this.model === model) return;
    if (this.landmarker) { this.landmarker.close(); this.landmarker = null; }
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODELS[model] || MODELS.lite, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      this.landmarker = await PoseLandmarker.createFromOptions(fileset, opts('GPU'));
      this.delegate = 'GPU';
    } catch (e) {
      console.warn('GPU delegate failed, using CPU', e);
      this.landmarker = await PoseLandmarker.createFromOptions(fileset, opts('CPU'));
      this.delegate = 'CPU';
    }
    this.model = model;
  }

  async startCamera(facing = 'environment') {
    this.stopCamera();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
    const v = this.video;
    v.muted = true; v.playsInline = true;
    v.srcObject = this.stream;
    await v.play();
    if (v.readyState < 2) await new Promise((r) => v.addEventListener('loadeddata', r, { once: true }));
    this.resetFilters();
  }

  stopCamera() {
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
  }

  resetFilters() { for (const f of this.filters) { f.x.reset(); f.y.reset(); } }

  get size() { return { w: this.video.videoWidth || 1280, h: this.video.videoHeight || 720 }; }

  // undefined = no new camera frame; null = nobody in view; array = 33 landmarks
  detect(nowMs) {
    const v = this.video;
    if (!this.landmarker || !this.stream || v.readyState < 2 || !v.videoWidth) return undefined;
    if (v.currentTime === this.lastVT) return undefined;
    this.lastVT = v.currentTime;
    const ts = Math.max(nowMs, this.lastTs + 1);
    this.lastTs = ts;
    let res;
    const t0 = performance.now();
    try { res = this.landmarker.detectForVideo(v, ts); } catch (e) { console.warn(e); return undefined; }
    this.lastMs = performance.now() - t0;
    const L = res && res.landmarks && res.landmarks[0];
    if (!L) { this.resetFilters(); return null; }
    const vw = v.videoWidth, vh = v.videoHeight, t = ts / 1000;
    for (let i = 0; i < 33; i++) {
      const p = L[i];
      let x = p.x * vw;
      if (this.mirror) x = vw - x;
      const o = this.out[i];
      o.x = this.filters[i].x.filter(x, t);
      o.y = this.filters[i].y.filter(p.y * vh, t);
      o.v = p.visibility ?? 1;
    }
    return this.out;
  }
}
