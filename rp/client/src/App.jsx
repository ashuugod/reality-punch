import {useEffect, useRef, useState} from 'react'; import {socket, pid} from './net'; import {startTracker} from './tracker'; import Scene, {bus, animPunch, ARENAS} from './Scene'; import {sfx, unlock, setVolume} from './audio';
const link = c => `${location.origin}/room/${c}`, H = {fontFamily:'Impact, "Arial Black", sans-serif', letterSpacing:2}, mmss = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const Bar = ({v, c}) => <div style={{width:240, height:12, background:'#222', border:'1px solid #444', transform:'skewX(-15deg)'}}><div style={{width:v+'%', height:'100%', background:c, transition:'width .25s'}}/></div>;
export default function App() {
  const [screen, setScreen] = useState('menu'), [room, setRoom] = useState(null), [stt, setStt] = useState({}), [clock, setClock] = useState({round:1, left:60, wins:{}}), [err, setErr] = useState(''),
    [join, setJoin] = useState(''), [cam, setCam] = useState(false), [sens, setSens] = useState(1), [ping, setPing] = useState(0), [res, setRes] = useState(null), [log, setLog] = useState(''),
    [hint, setHint] = useState(''), [hands, setHands] = useState({l:0, r:0, c:0}), [devs, setDevs] = useState([]), [vol, setVol] = useState(.7), [q, setQ] = useState(1), [tally, setTally] = useState({n:0, hit:0, blk:0});
  const video = useRef(), cv = useRef(), stop = useRef(null), sensR = useRef(1), scr = useRef('menu'), cal = useRef(null), calS = useRef(null), fc = useRef(0), tl = useRef({n:0, hit:0, blk:0}), tp = useRef(0);
  sensR.current = sens; scr.current = screen;
  useEffect(() => {
    socket.on('connect', () => setErr('')); socket.on('disconnect', () => setErr('Connection lost - reconnecting…'));
    socket.on('room', r => { setRoom(r); if (scr.current === 'menu') setScreen('lobby'); });
    socket.on('start', d => { tl.current = {n:0, hit:0, blk:0}; setTally({...tl.current}); bus.ko = null; setStt(d.state); setClock(d.clock); setRes(null); setScreen('match'); sfx.bell(1); sfx.crowd(true); });
    socket.on('resume', d => { setStt(d.state); setClock(d.clock); setScreen('match'); sfx.crowd(true); });
    socket.on('state', setStt); socket.on('clock', setClock);
    socket.on('pose', d => { bus.op.l = d.l; bus.op.r = d.r; bus.op.dodge = d.dodge || 0; });
    socket.on('punch', p => { animPunch(p.by === pid ? 'me' : 'op', p.type); sfx.whoosh(); });
    socket.on('result', r => { const mineA = r.by === pid;
      if (mineA) { if (r.res === 'hit') tl.current.hit++; if (r.res === 'block') tl.current.blk++; setTally({...tl.current}); }
      if (r.res === 'hit') { sfx.hit(); if (mineA) { bus.spark = {p:[0,1.7,-1.75]}; bus.op.hit = 1; } else { bus.shake = .18; bus.flash = 1; bus.me.hit = 1; } }
      else if (r.res === 'block') { sfx.block(); if (mineA) bus.spark = {p:[0,1.5,-1.7]}; else bus.shake = .04; }
      setHint((mineA ? '' : 'OPPONENT ') + r.res.toUpperCase() + (r.dmg ? ` -${r.dmg}` : '')); setTimeout(() => setHint(''), 700); });
    socket.on('roundEnd', d => { sfx.bell(2); setHint(d.winner ? (d.winner === pid ? 'ROUND WON' : 'ROUND LOST') : 'ROUND DRAW'); setTimeout(() => setHint(''), 2500); });
    socket.on('round', d => { setStt(d.state); setClock(d.clock); sfx.bell(1); });
    socket.on('over', r => { if (r.ko) { bus.ko = r.winner === pid ? 'op' : 'me'; sfx.ko(); } if (r.winner === pid) sfx.win(); else if (r.winner) sfx.lose(); sfx.crowd(false); setRes(r); setScreen('over'); });
    const t = setInterval(() => { const a = performance.now(); socket.emit('ping', () => setPing(Math.round(performance.now() - a))); }, 2000);
    const m = location.pathname.match(/^\/room\/([A-Za-z0-9]{6})/); if (m) doJoin(m[1]);
    return () => clearInterval(t);
  }, []);
  const doCreate = () => socket.emit('create', r => history.pushState({}, '', '/room/' + r.code));
  const doJoin = c => socket.emit('join', c, r => { if (r.error) setErr(r.error); else { setErr(''); history.pushState({}, '', '/room/' + r.code); } });
  const leave = () => { socket.emit('leave'); sfx.crowd(false); setRoom(null); setScreen('menu'); history.pushState({}, '', '/'); };
  const stopCam = () => { stop.current?.(); stop.current = null; video.current?.srcObject?.getTracks().forEach(t => t.stop()); };
  const enableCam = async id => { try { unlock(); stopCam();
    video.current.srcObject = await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320}, height:{ideal:240}, frameRate:{ideal:30}, ...(id ? {deviceId:{exact:id}} : {})}}); await video.current.play();
    setLog('Loading hand model…');
    stop.current = await startTracker(video.current, f => {
      bus.me.l = f.l; bus.me.r = f.r; bus.me.dodge = f.dodge; if (calS.current && f.cx != null) calS.current.push([f.cx, f.gy]);
      if (++fc.current % 8 === 0) setHands({l:f.seen.l, r:f.seen.r, c:f.conf});
      const now = performance.now(); if (scr.current === 'match' && now - tp.current > 33) { tp.current = now; socket.volatile.emit('pose', {l:f.l, r:f.r, guard:f.guard, dodge:f.dodge}); }
      f.punches.forEach(t => { setLog('Punch: ' + t); if (scr.current === 'match') { animPunch('me', t); socket.emit('punch', t); } else { animPunch('me', t); sfx.whoosh(); } });
      const c = cv.current, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#0f0'; f.marks.forEach(h => h.forEach(p => x.fillRect(p.x*c.width-2, p.y*c.height-2, 4, 4))); }, () => sensR.current, () => cal.current);
    setDevs((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput')); setCam(true); socket.emit('cam', true); setLog('Tracking ready'); }
    catch (e) { setErr('Camera/model error: ' + e.message); } };
  const disableCam = () => { stopCam(); setCam(false); socket.emit('cam', false); socket.emit('ready', false); setLog(''); };
  const calibrate = () => { calS.current = []; setLog('Calibrating 3s: hold both hands in your guard, centered…');
    setTimeout(() => { const s = calS.current; calS.current = null; if (!s || s.length < 20) return setLog('Calibration failed: keep both hands visible');
      cal.current = {cx:s.reduce((a, b) => a + b[0], 0)/s.length, gy:s.reduce((a, b) => a + b[1], 0)/s.length}; setLog('Calibrated'); }, 3000); };
  const mine = room?.players.find(p => p.id === pid), opp = room?.players.find(p => p.id !== pid), host = room?.host === pid;
  const mo = stt[pid] || {hp:100, sta:100}, oo = stt[opp?.id] || {hp:100, sta:100}, acc = tally.n ? Math.round(tally.hit/tally.n*100) : 0;
  const btn = {background:'linear-gradient(135deg,#d11,#a00)', color:'#fff', ...H, fontSize:16, textTransform:'uppercase'};
  return <div style={{height:'100%', position:'relative', background:'radial-gradient(circle at 50% 0,#1a1a2a,#07070b)'}}>
    <div style={{position:'absolute', right:8, bottom:8, zIndex:5, width:200}}>
      <div style={{position:'relative'}}><video ref={video} muted playsInline style={{width:200, transform:'scaleX(-1)', borderRadius:6, background:'#000'}}/>
        <canvas ref={cv} width={200} height={150} style={{position:'absolute', left:0, top:0, transform:'scaleX(-1)'}}/></div>
      <small>L {hands.l ? '●' : '○'} R {hands.r ? '●' : '○'} · conf {Math.round(hands.c*100)}% · {ping}ms<br/>{log}</small></div>
    {screen === 'match' && <>
      <div style={{position:'absolute', zIndex:4, top:10, left:10, ...H}}><span style={{color:'#4af'}}>OPPONENT</span> <Bar v={oo.hp} c="#e33"/><Bar v={oo.sta} c="#ec3"/></div>
      <div style={{position:'absolute', zIndex:4, bottom:10, left:10, ...H}}><span style={{color:'#f55'}}>YOU</span> <Bar v={mo.hp} c="#3e3"/><Bar v={mo.sta} c="#3be"/>
        <small>Punches {tally.n} · Hits {tally.hit} · Blocked {tally.blk} · Acc {acc}%</small></div>
      <div style={{position:'absolute', zIndex:4, top:8, left:0, right:0, textAlign:'center', ...H, fontSize:26}}>ROUND {clock.round}/3 · {mmss(Math.max(0, clock.left))}<br/>
        <small>{'● '.repeat(clock.wins[pid] || 0)}{'○ '.repeat(2 - (clock.wins[pid] || 0))} – {'● '.repeat(clock.wins[opp?.id] || 0)}{'○ '.repeat(2 - (clock.wins[opp?.id] || 0))}</small></div>
      {hint && <div style={{position:'absolute', zIndex:4, top:'38%', left:0, right:0, textAlign:'center', ...H, fontSize:44, color:'#fc3', textShadow:'0 0 12px #000'}}>{hint}</div>}
      <button style={{position:'absolute', zIndex:4, top:8, right:8, ...btn}} onClick={leave}>Leave</button>
</>}
    <div style={{position:'absolute', inset:0}}><Scene arena={room?.arena || 0} quality={q}/></div>
    {screen !== 'match' && <div style={{maxWidth:500, margin:'4vh auto', textAlign:'center', position:'relative', zIndex:3, background:'rgba(5,5,10,.6)', padding:16, borderRadius:12}}>
      <h1 style={{...H, fontSize:56, margin:0}}><span style={{color:'#e22'}}>REALITY</span> <span style={{color:'#38f'}}>PUNCH</span></h1>
      {!cam ? <button style={btn} onClick={() => enableCam()}>Enable camera</button> : <div>
        <button style={btn} onClick={calibrate}>Calibrate</button><button style={btn} onClick={disableCam}>Disable camera</button>
        <div>Sensitivity <input type="range" min=".5" max="2" step=".1" value={sens} onChange={e => setSens(+e.target.value)}/>
          <select onChange={e => enableCam(e.target.value)}>{devs.map(d => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Camera'}</option>)}</select></div>
        <small>Test: throw punches at the camera. Shift both hands sideways to dodge. Hands up = guard.</small></div>}
      <div>Volume <input type="range" min="0" max="1" step=".05" value={vol} onChange={e => { setVol(+e.target.value); setVolume(+e.target.value); }}/>
        <select value={q} onChange={e => setQ(+e.target.value)}><option value={1}>High graphics</option><option value={0}>Low graphics</option></select>
        <button style={btn} onClick={() => document.documentElement.requestFullscreen?.()}>Fullscreen</button></div>
      {err && <p style={{color:'#f66'}}>{err}</p>}
      {screen === 'menu' && <><button style={btn} onClick={doCreate}>Create private room</button>
        <div><input placeholder="ROOM CODE" value={join} maxLength={6} onChange={e => setJoin(e.target.value.toUpperCase())}/><button style={btn} onClick={() => doJoin(join)}>Join</button></div></>}
      {screen === 'lobby' && room && <><h2 style={H}>ROOM {room.code}</h2><input readOnly value={link(room.code)} style={{width:'75%'}}/><button style={btn} onClick={() => navigator.clipboard.writeText(link(room.code))}>Copy</button>
        <p>You ({host ? 'host · RED' : 'guest · BLUE'}): {mine?.ready ? 'READY' : 'not ready'} · camera {mine?.cam ? 'on' : 'off'}<br/>
          Opponent: {opp ? `${opp.on ? 'online' : 'reconnecting…'} · camera ${opp.cam ? 'on' : 'off'} · ${opp.ready ? 'READY' : 'not ready'}` : 'waiting…'}</p>
        <div>Arena: {host ? <select value={room.arena} onChange={e => socket.emit('arena', +e.target.value)}>{ARENAS.map((a, i) => <option key={i} value={i}>{a.n}</option>)}</select> : ARENAS[room.arena].n}</div>
        <button style={btn} disabled={!cam} onClick={() => { unlock(); socket.emit('ready', !mine?.ready); }}>{mine?.ready ? 'Unready' : 'Ready'}</button>
        {host && <button style={btn} disabled={!opp || !room.players.every(p => p.ready)} onClick={() => socket.emit('start')}>Start match</button>}
        <button style={btn} onClick={leave}>Leave</button></>}
      {screen === 'over' && res && <><h2 style={{...H, fontSize:44}}>{res.winner === pid ? 'YOU WIN' : res.winner ? 'YOU LOSE' : 'DRAW'}{res.ko ? ' BY KO' : ''} {res.reason || ''}</h2>
        {[pid, opp?.id].map((id, i) => res.stats[id] && <p key={i}>{i ? 'Opponent' : 'You'}: {res.stats[id].n} punches · {res.stats[id].hit} hits · {res.stats[id].blk} blocked · {res.stats[id].miss} missed · {Math.round(res.stats[id].dmg)} damage · {res.stats[id].n ? Math.round(res.stats[id].hit/res.stats[id].n*100) : 0}% acc</p>)}
        <button style={btn} disabled={!cam} onClick={() => { socket.emit('ready', true); setScreen('lobby'); }}>Rematch</button><button style={btn} onClick={() => setScreen('lobby')}>Return to lobby</button></>}
    </div>}</div>; }
