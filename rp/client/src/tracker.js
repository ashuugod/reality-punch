import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision';
// Punch detection from relative hand-size growth (toward camera) and wrist velocity.
export async function startTracker(video, onFrame, getSens) {
  const fs = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  const lm = await HandLandmarker.createFromOptions(fs, {numHands:2, runningMode:'VIDEO',
    baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'}});
  const H = {left:null, right:null}, last = {left:0, right:0}; let raf, lastT = -1, stop = false;
  const loop = () => { if (stop) return; raf = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastT) return; lastT = video.currentTime;
    const now = performance.now(), res = lm.detectForVideo(video, now), seen = {}, punches = [], marks = [];
    res.landmarks.forEach((p, i) => { marks.push(p);
      // Input is unmirrored, so MediaPipe's label is flipped relative to the user's real hand.
      const side = res.handedness[i][0].categoryName === 'Left' ? 'right' : 'left'; seen[side] = 1;
      const w = p[0], size = Math.hypot(p[0].x-p[9].x, p[0].y-p[9].y), prev = H[side], k = getSens();
      if (prev && now-prev.t < 200) { const dt = (now-prev.t)/1000, sm = prev.size*0.6 + size*0.4;
        const g = (sm-prev.size)/prev.size/dt, vx = (w.x-prev.x)/dt*-1, vy = (prev.y-w.y)/dt;
        if (now-last[side] > 450) { let t = null;
          if (g > 1.8/k) t = side === 'left' ? 'jab' : 'cross';
          else if (vy > 2.2/k && vy > Math.abs(vx)) t = 'upper';
          else if (Math.abs(vx) > 2.6/k) t = side === 'left' ? 'lhook' : 'rhook';
          if (t) { last[side] = now; punches.push(t); } }
        H[side] = {x:w.x, y:w.y, size:sm, t:now}; }
      else H[side] = {x:w.x, y:w.y, size, t:now}; });
    ['left','right'].forEach(s => { if (!seen[s] && H[s] && now-H[s].t > 400) H[s] = null; });
    const L=H.left, R=H.right, guard = !!(L && R && L.y < 0.6 && R.y < 0.6 && Math.abs(L.x-R.x) < 0.5);
    const pose = s => H[s] ? [(0.5-H[s].x)*2, (0.5-H[s].y)*2] : [0, -0.6]; // mirrored x, up = +y
    onFrame({l:pose('left'), r:pose('right'), guard, punches, marks}); };
  loop(); return () => { stop = true; cancelAnimationFrame(raf); lm.close(); };
}
