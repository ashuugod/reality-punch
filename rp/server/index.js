import express from 'express'; import http from 'http'; import cors from 'cors'; import {Server} from 'socket.io';
const ORIGIN = process.env.CLIENT_ORIGIN || '*';
const app = express(); app.use(cors({origin: ORIGIN})); app.get('/', (_, r) => r.send('ok'));
const srv = http.createServer(app);
const io = new Server(srv, {cors: {origin: ORIGIN}});
const P = { // dmg, stamina cost, cooldown ms
  jab:{d:6,s:5,c:350}, cross:{d:10,s:8,c:500}, lhook:{d:12,s:11,c:650}, rhook:{d:12,s:11,c:650}, upper:{d:14,s:13,c:750}};
const rooms = {};
const code = () => { const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c=Array.from({length:6},()=>a[Math.random()*a.length|0]).join(''); } while (rooms[c]); return c; };
const pub = r => ({code:r.code, host:r.order[0], started:r.started, players:r.order.map(id=>({id, ready:r.p[id].ready}))});
const st = r => Object.fromEntries(r.order.map(id=>[id,{hp:r.p[id].hp, sta:r.p[id].sta}]));
const fresh = () => ({ready:false, hp:100, sta:100, guard:false, last:0});
io.on('connection', s => {
  const R = () => rooms[s.data.code];
  s.on('ping', cb => cb && cb());
  s.on('create', cb => { const c=code(); rooms[c]={code:c, order:[s.id], p:{[s.id]:fresh()}, started:false}; s.join(c); s.data.code=c; cb({code:c}); io.to(c).emit('room', pub(rooms[c])); });
  s.on('join', (c, cb) => { c=String(c||'').toUpperCase(); const r=rooms[c];
    if (!r) return cb({error:'Room not found'}); if (r.order.length>=2) return cb({error:'Room is full'});
    r.order.push(s.id); r.p[s.id]=fresh(); s.join(c); s.data.code=c; cb({code:c}); io.to(c).emit('room', pub(r)); });
  s.on('ready', v => { const r=R(); if (!r||r.started) return; r.p[s.id].ready=!!v; io.to(r.code).emit('room', pub(r)); });
  s.on('start', () => { const r=R(); if (!r||r.order[0]!==s.id||r.order.length<2||!r.order.every(i=>r.p[i].ready)) return;
    r.started=true; r.order.forEach(i=>Object.assign(r.p[i], fresh(), {ready:true})); io.to(r.code).emit('start', st(r)); });
  s.on('pose', d => { const r=R(); if (!r) return; r.p[s.id].guard=!!d.guard; s.to(r.code).volatile.emit('pose', d); });
  s.on('punch', type => { const r=R(), cfg=P[type]; if (!r||!r.started||!cfg) return;
    const me=r.p[s.id], now=Date.now(); if (now-me.last<cfg.c || me.sta<cfg.s) return;
    me.last=now; me.sta-=cfg.s; const oid=r.order.find(i=>i!==s.id); if (!oid) return;
    const op=r.p[oid]; const dmg = op.guard ? cfg.d*0.2 : cfg.d; op.hp=Math.max(0, op.hp-dmg);
    io.to(r.code).emit('punch', {by:s.id, type, hit:true, blocked:op.guard, dmg});
    io.to(r.code).emit('state', st(r));
    if (op.hp<=0) { r.started=false; r.order.forEach(i=>r.p[i].ready=false); io.to(r.code).emit('over', {winner:s.id}); io.to(r.code).emit('room', pub(r)); } });
  s.on('leave', () => leave(s)); s.on('disconnect', () => leave(s));
});
function leave(s) { const r=rooms[s.data.code]; if (!r) return; s.leave(r.code); delete s.data.code;
  r.order=r.order.filter(i=>i!==s.id); delete r.p[s.id];
  if (!r.order.length) return delete rooms[r.code];
  if (r.started) { io.to(r.code).emit('over', {winner:r.order[0], reason:'Opponent left'}); r.started=false; }
  r.order.forEach(i=>r.p[i].ready=false); io.to(r.code).emit('room', pub(r)); }
setInterval(() => { for (const r of Object.values(rooms)) if (r.started) { r.order.forEach(i=>r.p[i].sta=Math.min(100, r.p[i].sta+2)); io.to(r.code).emit('state', st(r)); } }, 250);
srv.listen(process.env.PORT||3001, () => console.log('listening'));
