import {useEffect, useRef, useState} from 'react'; import {socket} from './net'; import {startTracker} from './tracker'; import Scene, {bus, animPunch} from './Scene';
const link = c => `${location.origin}/room/${c}`;
export default function App() {
  const [screen, setScreen] = useState('menu'), [room, setRoom] = useState(null), [stt, setStt] = useState({}), [err, setErr] = useState(''), [join, setJoin] = useState(''),
    [cam, setCam] = useState(false), [sens, setSens] = useState(1), [ping, setPing] = useState(0), [res, setRes] = useState(null), [log, setLog] = useState('');
  const video = useRef(), cv = useRef(), stop = useRef(), sensR = useRef(1), screenR = useRef('menu'), stats = useRef({n:0, hit:0, dmg:0});
  sensR.current = sens; screenR.current = screen; const me = socket.id;
  useEffect(() => {
    socket.on('room', r => { setRoom(r); if (screenR.current === 'menu') setScreen('lobby'); });
    socket.on('start', s => { setStt(s); stats.current = {n:0, hit:0, dmg:0}; setRes(null); setScreen('match'); });
    socket.on('state', setStt);
    socket.on('pose', d => { bus.op.l = d.l; bus.op.r = d.r; });
    socket.on('punch', p => { animPunch(p.by === socket.id ? 'me' : 'op', p.type);
      if (p.by === socket.id) { stats.current.hit++; stats.current.dmg += p.dmg; } else bus.shake = p.blocked ? .03 : .15; });
    socket.on('over', r => { setRes({...r, stats:{...stats.current}}); setScreen('over'); });
    const t = setInterval(() => { const a = performance.now(); socket.emit('ping', () => setPing(Math.round(performance.now()-a))); }, 2000);
    const m = location.pathname.match(/^\/room\/([A-Za-z0-9]{6})/); if (m) doJoin(m[1]);
    return () => clearInterval(t);
  }, []);
  const doCreate = () => socket.emit('create', r => { history.pushState({}, '', '/room/' + r.code); });
  const doJoin = c => socket.emit('join', c, r => { if (r.error) setErr(r.error); else { setErr(''); history.pushState({}, '', '/room/' + r.code); } });
  const leave = () => { socket.emit('leave'); setRoom(null); setScreen('menu'); history.pushState({}, '', '/'); };
  const enableCam = async () => { try {
    const deviceId = undefined; video.current.srcObject = await navigator.mediaDevices.getUserMedia({video:{width:640, height:480, deviceId}}); await video.current.play();
    setLog('Loading hand model…'); stop.current = await startTracker(video.current, f => {
      bus.me.l = f.l; bus.me.r = f.r;
      if (screenR.current === 'match') { socket.volatile.emit('pose', {l:f.l, r:f.r, guard:f.guard}); }
      f.punches.forEach(t => { animPunch('me', t); setLog('Punch: ' + t); if (screenR.current === 'match') { stats.current.n++; socket.emit('punch', t); } });
      const c = cv.current, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#0f0';
      f.marks.forEach(h => h.forEach(p => x.fillRect(p.x*c.width-2, p.y*c.height-2, 4, 4))); }, () => sensR.current);
    setCam(true); setLog('Tracking ready'); } catch (e) { setErr('Camera/model error: ' + e.message); } };
  const mine = room?.players.find(p => p.id === me), opp = room?.players.find(p => p.id !== me), host = room?.host === me;
  const Bar = ({v, c}) => <div style={{width:220, height:10, background:'#333'}}><div style={{width:v+'%', height:'100%', background:c}}/></div>;
  const mo = stt[me] || {hp:100, sta:100}, oo = stt[opp?.id] || {hp:100, sta:100};
  return <div style={{height:'100%', position:'relative'}}>
    <div style={{position:'absolute', right:8, bottom:8, zIndex:5, width:200}}>
      <div style={{position:'relative'}}><video ref={video} muted playsInline style={{width:200, transform:'scaleX(-1)', borderRadius:6, background:'#000'}}/>
        <canvas ref={cv} width={200} height={150} style={{position:'absolute', left:0, top:0, transform:'scaleX(-1)'}}/></div>
      <small>{log} · {ping}ms</small>
    </div>
    {screen === 'match' && <><div style={{position:'absolute', zIndex:4, top:10, left:10}}>Opponent <Bar v={oo.hp} c="#e33"/><Bar v={oo.sta} c="#ec3"/></div>
      <div style={{position:'absolute', zIndex:4, bottom:10, left:10}}>You <Bar v={mo.hp} c="#3e3"/><Bar v={mo.sta} c="#3be"/></div></>}
    {screen === 'match' && <Scene/>}
    {screen !== 'match' && <div style={{maxWidth:460, margin:'8vh auto', textAlign:'center'}}>
      <h1>REALITY PUNCH</h1>
      {!cam && <button onClick={enableCam}>Enable camera</button>}
      {cam && <div>Sensitivity <input type="range" min=".5" max="2" step=".1" value={sens} onChange={e => setSens(+e.target.value)}/> (test punches in front of the preview)</div>}
      {err && <p style={{color:'#f66'}}>{err}</p>}
      {screen === 'menu' && <><button onClick={doCreate}>CREATE PRIVATE ROOM</button><div><input placeholder="ROOM CODE" value={join} maxLength={6} onChange={e => setJoin(e.target.value.toUpperCase())}/><button onClick={() => doJoin(join)}>JOIN</button></div>
        <p style={{opacity:.7}}>Throw jabs/crosses forward toward the camera, hooks sideways, uppercuts upward. Hold both hands up to guard.</p></>}
      {screen === 'lobby' && room && <><h2>Room {room.code}</h2><input readOnly value={link(room.code)} style={{width:'80%'}}/><button onClick={() => navigator.clipboard.writeText(link(room.code))}>Copy</button>
        <p>You ({host ? 'host' : 'guest'}): {mine?.ready ? 'READY' : 'not ready'}<br/>Opponent: {opp ? (opp.ready ? 'READY' : 'not ready') : 'waiting…'}</p>
        <button disabled={!cam} onClick={() => socket.emit('ready', !mine?.ready)}>{mine?.ready ? 'Unready' : 'Ready'}</button>
        {host && <button disabled={!opp || !room.players.every(p => p.ready)} onClick={() => socket.emit('start')}>START MATCH</button>}
        <button onClick={leave}>Leave</button></>}
      {screen === 'over' && res && <><h2>{res.winner === me ? 'YOU WIN' : 'YOU LOSE'} {res.reason || ''}</h2>
        <p>Punches {res.stats.n} · Hits {res.stats.hit} · Damage {Math.round(res.stats.dmg)}</p>
        <button onClick={() => setScreen('lobby')}>Return to lobby</button></>}
    </div>}</div>; }
