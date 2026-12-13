import express from 'express'; import http from 'http'; import cors from 'cors'; import {Server} from 'socket.io';
const ORIGIN = process.env.CLIENT_ORIGIN || '*', ROUNDS = 3, ROUND_S = 60, BREAK_MS = 4000, GRACE_MS = 20000, FLIGHT_MS = 170;
const app = express(); app.use(cors({origin: ORIGIN})); app.get('/', (_, r) => r.send('ok'));
const srv = http.createServer(app), io = new Server(srv, {cors: {origin: ORIGIN}});
const P = {jab:{d:6,s:5,c:350}, cross:{d:10,s:8,c:500}, lhook:{d:12,s:11,c:650}, rhook:{d:12,s:11,c:650}, lupper:{d:14,s:13,c:750}, rupper:{d:14,s:13,c:750}};
const rooms = {}, where = {};
const gen = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({length:6}, () => a[Math.random()*a.length|0]).join(''); } while (rooms[c]); return c; };
const zero = () => ({n:0, hit:0, blk:0, miss:0, dmg:0});
const mkP = () => ({ready:false, cam:false, hp:100, sta:100, guard:false, dodge:0, poseAt:0, dodgeAt:0, last:0, wins:0, st:zero(), sock:null, timer:null});
const pub = r => ({code:r.code, host:r.order[0], started:r.started, arena:r.arena, players:r.order.map(id => ({id, ready:r.p[id].ready, cam:r.p[id].cam, on:!!r.p[id].sock}))});
const stt = r => Object.fromEntries(r.order.map(i => [i, {hp:Math.round(r.p[i].hp), sta:Math.round(r.p[i].sta)}]));
const clock = r => ({round:r.round, left:r.left, phase:r.phase, wins:Object.fromEntries(r.order.map(i => [i, r.p[i].wins]))});
const num = v => Math.max(-1.5, Math.min(1.5, +v || 0)), pair = a => Array.isArray(a) ? [num(a[0]), num(a[1])] : [0, 0];
const ack = f => typeof f === 'function' ? f : () => {};

function resetRound(r) { r.phase = 'fight'; r.left = ROUND_S; r.order.forEach(i => Object.assign(r.p[i], {hp:100, sta:100, guard:false, dodge:0})); }
function begin(r) { r.started = true; r.mid = (r.mid || 0) + 1; r.round = 1; r.order.forEach(i => { r.p[i].wins = 0; r.p[i].st = zero(); }); resetRound(r);
  io.to(r.code).emit('start', {state:stt(r), clock:clock(r), arena:r.arena}); }
function finish(r, winner, extra = {}) { if (!r.started) return; r.started = false;
  io.to(r.code).emit('over', {winner, stats:Object.fromEntries(r.order.map(i => [i, r.p[i].st])), ...extra});
  r.order.forEach(i => r.p[i].ready = false); io.to(r.code).emit('room', pub(r)); }
function endRound(r, ko) { if (r.phase !== 'fight') return; r.phase = 'break'; const mid = r.mid, [a, b] = r.order;
  let w = ko || null; if (!w) { const d = r.p[a].hp - r.p[b].hp; w = d > 0 ? a : d < 0 ? b : null; } if (w) r.p[w].wins++;
  io.to(r.code).emit('roundEnd', {round:r.round, winner:w, ko:!!ko}); io.to(r.code).emit('state', stt(r));
  const x = r.p[a].wins, y = r.p[b].wins;
  if (ko || x >= 2 || y >= 2 || r.round >= ROUNDS) return setTimeout(() => { if (r.mid !== mid) return;
    let win = ko || (x > y ? a : y > x ? b : null); if (!win) { const d = r.p[a].st.dmg - r.p[b].st.dmg; win = d > 0 ? a : d < 0 ? b : null; } finish(r, win, {ko:!!ko}); }, ko ? 400 : 1500);
  setTimeout(() => { if (r.mid !== mid || !r.started) return; r.round++; resetRound(r); io.to(r.code).emit('round', {state:stt(r), clock:clock(r)}); }, BREAK_MS); }
function resolve(r, a, o, type, mid) { if (r.mid !== mid || !r.started || r.phase !== 'fight') return;
  const A = r.p[a], O = r.p[o], now = Date.now(), fresh = now - O.poseAt < 700; let res = 'hit', dmg = P[type].d * (.6 + .4*A.sta/100);
  if (fresh && O.dodge !== 0 && now - O.dodgeAt < 900) { res = 'miss'; dmg = 0; A.st.miss++; }
  else if (fresh && O.guard) { res = 'block'; dmg *= type.endsWith('upper') ? .5 : .2; O.sta = Math.max(0, O.sta - 3); A.st.blk++; }
  else A.st.hit++;
  O.hp = Math.max(0, O.hp - dmg); A.st.dmg += dmg;
  io.to(r.code).emit('result', {by:a, type, res, dmg:Math.round(dmg)}); io.to(r.code).emit('state', stt(r));
  if (O.hp <= 0) endRound(r, a); }
function removePlayer(r, pid) { const p = r.p[pid]; if (!p) return; clearTimeout(p.timer); const s = io.sockets.sockets.get(p.sock); s?.leave(r.code); if (s) delete s.data.code;
  const other = r.order.find(i => i !== pid); if (r.started) finish(r, other, {reason:'Opponent left'});
  r.order = r.order.filter(i => i !== pid); delete r.p[pid]; delete where[pid];
  if (!r.order.length) return delete rooms[r.code]; r.order.forEach(i => r.p[i].ready = false); io.to(r.code).emit('room', pub(r)); }

io.on('connection', s => {
  const pid = String(s.handshake.auth?.pid || '').slice(0, 64); if (pid.length < 16) return s.disconnect(true);
  s.data = {w:0, n:0}; const R = () => rooms[where[pid]];
  const on = (ev, fn) => s.on(ev, (...a) => { const t = Date.now(); if (t - s.data.w > 1000) { s.data.w = t; s.data.n = 0; } if (++s.data.n > 90) return; try { fn(...a); } catch {} });
  s.emit('hello', {pid});
  const r0 = R(); if (r0?.p[pid]) { const p = r0.p[pid]; clearTimeout(p.timer); p.sock = s.id; s.join(r0.code); io.to(r0.code).emit('room', pub(r0)); if (r0.started) s.emit('resume', {state:stt(r0), clock:clock(r0), arena:r0.arena}); }
  on('ping', cb => ack(cb)());
  on('create', cb => { const old = R(); if (old) removePlayer(old, pid); const c = gen();
    rooms[c] = {code:c, order:[pid], p:{[pid]:mkP()}, started:false, arena:0}; rooms[c].p[pid].sock = s.id; where[pid] = c; s.join(c); ack(cb)({code:c}); io.to(c).emit('room', pub(rooms[c])); });
  on('join', (c, cb) => { c = String(c || '').toUpperCase().slice(0, 6); const r = rooms[c]; if (!r) return ack(cb)({error:'Room not found'});
    if (r.p[pid]) return ack(cb)({code:c}); if (r.order.length >= 2) return ack(cb)({error:'Room is full'});
    const old = R(); if (old) removePlayer(old, pid); r.order.push(pid); r.p[pid] = mkP(); r.p[pid].sock = s.id; where[pid] = c; s.join(c); ack(cb)({code:c}); io.to(c).emit('room', pub(r)); });
  on('ready', v => { const r = R(); if (!r || r.started) return; r.p[pid].ready = !!v; io.to(r.code).emit('room', pub(r)); });
  on('cam', v => { const r = R(); if (!r) return; r.p[pid].cam = !!v; io.to(r.code).emit('room', pub(r)); });
  on('arena', i => { const r = R(); if (!r || r.started || r.order[0] !== pid || !Number.isInteger(i) || i < 0 || i > 3) return; r.arena = i; io.to(r.code).emit('room', pub(r)); });
  on('start', () => { const r = R(); if (!r || r.started || r.order[0] !== pid || r.order.length < 2 || !r.order.every(i => r.p[i].ready)) return; begin(r); });
  on('pose', d => { const r = R(); if (!r || !d || !r.started) return; const p = r.p[pid], dodge = d.dodge === 1 ? 1 : d.dodge === -1 ? -1 : 0, now = Date.now();
    if (dodge !== p.dodge && dodge) p.dodgeAt = now; p.dodge = dodge; p.guard = d.guard === true; p.poseAt = now;
    s.to(r.code).volatile.emit('pose', {l:pair(d.l), r:pair(d.r), guard:p.guard, dodge}); });
  on('punch', type => { const r = R(), cfg = P[type]; if (!r || !cfg || !r.started || r.phase !== 'fight') return;
    const me = r.p[pid], oid = r.order.find(i => i !== pid), now = Date.now(); if (!oid || now - me.last < cfg.c || me.sta < cfg.s) return;
    me.last = now; me.sta -= cfg.s; me.st.n++; io.to(r.code).emit('punch', {by:pid, type}); const mid = r.mid; setTimeout(() => resolve(r, pid, oid, type, mid), FLIGHT_MS); });
  on('leave', () => { const r = R(); if (r) removePlayer(r, pid); });
  s.on('disconnect', () => { const r = R(), p = r?.p[pid]; if (!p || p.sock !== s.id) return; p.sock = null; io.to(r.code).emit('room', pub(r)); p.timer = setTimeout(() => removePlayer(r, pid), GRACE_MS); });
});
setInterval(() => { for (const r of Object.values(rooms)) if (r.started && r.phase === 'fight') {
  r.order.forEach(i => { const p = r.p[i]; p.sta = Math.min(100, p.sta + 4); }); io.to(r.code).emit('state', stt(r));
  if ((r.tick = (r.tick || 0) + 1) % 2 === 0) { r.left--; io.to(r.code).emit('clock', clock(r)); if (r.left <= 0) endRound(r, null); } } }, 500);
srv.listen(process.env.PORT || 3001, () => console.log('listening'));
