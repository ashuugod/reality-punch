import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision';
// Six punches from hand-size growth (toward camera), wrist velocity, plus guard/dodge from calibrated hand centroid.
export async function startTracker(video, onFrame, getSens, getCal) {
  const fs = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  const mk = d => HandLandmarker.createFromOptions(fs, {numHands:2, runningMode:'VIDEO',
    baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate:d}});
  let lm; try { lm = await mk('GPU'); } catch { lm = await mk('CPU'); } // GPU inference, CPU fallback
  const H = {left:null, right:null}, last = {left:0, right:0}; let raf, lastT = -1, stop = false, dHold = 0, lastRun = 0; const SM = {left:[0,-.6], right:[0,-.6]};
  const loop = () => { if (stop) return; raf = requestAnimationFrame(loop); const t0 = performance.now(); if (t0 - lastRun < 30) return; lastRun = t0; // ~30 detections/s
    if (video.readyState < 2 || video.currentTime === lastT) return; lastT = video.currentTime;
    const now = performance.now(), res = lm.detectForVideo(video, now), seen = {}, punches = [], marks = []; let conf = 0;
    res.landmarks.forEach((p, i) => { marks.push(p); conf += res.handedness[i][0].score / res.landmarks.length;
      // Unmirrored input: MediaPipe's label is flipped relative to the user's real hand.
      const side = res.handedness[i][0].categoryName === 'Left' ? 'right' : 'left'; seen[side] = 1;
      const w = p[0], size = Math.hypot(p[0].x-p[9].x, p[0].y-p[9].y), prev = H[side], k = getSens();
      if (prev && now - prev.t < 200 && size > .04) { const dt = (now-prev.t)/1000, sm = prev.size*.6 + size*.4;
        const g = (sm-prev.size)/prev.size/dt, vx = (w.x-prev.x)/dt*-1, vy = (prev.y-w.y)/dt;
        if (now - last[side] > 450) { let t = null;
          if (g > 1.8/k) t = side === 'left' ? 'jab' : 'cross';
          else if (vy > 2.2/k && vy > Math.abs(vx)) t = side === 'left' ? 'lupper' : 'rupper';
          else if (Math.abs(vx) > 2.6/k) t = side === 'left' ? 'lhook' : 'rhook';
          if (t) { last[side] = now; punches.push(t); } }
        H[side] = {x:w.x, y:w.y, size:sm, t:now}; } else H[side] = {x:w.x, y:w.y, size, t:now}; });
    ['left','right'].forEach(s => { if (!seen[s] && H[s] && now - H[s].t > 400) H[s] = null; });
    const L = H.left, R = H.right, both = !!(L && R), cal = getCal() || {cx:0, gy:.5};
    const cx = both ? (.5 - (L.x+R.x)/2)*2 : null, gy = both ? (L.y+R.y)/2 : null;
    const guard = both && L.y < cal.gy + .1 && R.y < cal.gy + .1 && Math.abs(L.x-R.x) < .5;
    const raw = both && Math.abs(cx - cal.cx) > .3 ? Math.sign(cx - cal.cx) : 0; dHold = raw ? dHold + 1 : 0; // must persist 3 frames
    const pose = s => { const g = H[s] ? [(.5-H[s].x)*2, (.5-H[s].y)*2] : [0, -.6]; SM[s][0] += (g[0]-SM[s][0])*.6; SM[s][1] += (g[1]-SM[s][1])*.6; return [SM[s][0], SM[s][1]]; };
    onFrame({l:pose('left'), r:pose('right'), guard, dodge:dHold >= 3 ? raw : 0, punches, marks, seen:{l:!!L, r:!!R}, conf, cx, gy}); };
  loop(); return () => { stop = true; cancelAnimationFrame(raf); lm.close(); };
}
