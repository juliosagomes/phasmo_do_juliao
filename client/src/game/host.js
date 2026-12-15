// Lógica autoritativa da partida. Roda só no navegador do host.
import { BAL } from '../config.js';
import { canHear, ROOMS, ROOM_LABELS, normalizeName, CAUSES } from '../../../shared/game-defs.js';
import {
  roomAt, randomPointInRoom, waypointsTo, doorsOfRoom, DOORS, OBJECTS, SWITCHES, CLOSET, SPAWNS, EYE_H,
} from '../world/rooms.js';
import { evaluateResponse, huntCheck } from '../ghost/engine.js';
import { GhostBrain } from '../ghost/brain.js';
import { HOST_ID } from '../net/peer.js';

const nowS = () => performance.now() / 1000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class HostGame {
  constructor(net, roster, ficha) {
    this.net = net;
    this.ficha = ficha;
    this.start = nowS();
    this.over = false;

    this.players = new Map();
    roster.forEach((r, i) => {
      const [x, z] = SPAWNS[i % SPAWNS.length];
      this.players.set(r.id, {
        id: r.id, name: r.name, pos: [x, EYE_H, z], yaw: Math.PI / 2, room: 'fora',
        flash: false, hidden: false, alive: true, sanity: 100, mic: 0,
      });
    });

    this.lights = Object.fromEntries(ROOMS.map((r) => [r, false]));
    this.doors = Object.fromEntries(DOORS.map((d) => [d.id, { open: d.id !== 'frente', locked: false }]));
    const startRoom = pick(['quarto', 'cozinha', 'corredor']);
    const [gx, gz] = randomPointInRoom(startRoom);
    this.ghost = {
      room: startRoom, x: gx, z: gz, raiva: 10,
      hunting: false, huntUntil: 0, lastHuntEnd: -1e9, targetId: null,
    };
    this.cold = Object.fromEntries(ROOMS.map((r) => [r, 0])); // até quando o cômodo está gelado
    this.objects = Object.fromEntries(OBJECTS.map((o) => [o.id, { room: o.room, pos: o.pos.slice() }]));
    this.journal = { nome: '', causa: '', por: '' };
    this.events = []; // { at, text } para a LLM
    this.cooldownUntil = {};
    this.debug = { pensamento: '', fala: null, aceitas: [], recusadas: [], log: [], falasOuvidas: [] };

    this.brain = new GhostBrain({
      sala: net.code,
      ficha,
      getEstado: () => this.estadoParaLLM(),
      onResponse: (resp, gatilho) => this.applyResponse(resp, gatilho),
      onLog: (m) => this.log(m),
    });

    net.onFromClient((id, msg) => this.onMessage(id, msg));
    net.onLeave((id) => {
      const p = this.players.get(id);
      if (p) {
        this.players.delete(id);
        this.toastAll(`${p.name} saiu da partida`);
        this.checkAllDead();
      }
    });

    this.lastTick = nowS();
    this.lastSnap = 0;
    this.timer = setInterval(() => this.tick(), 100);
  }

  // ---------- utilidades ----------
  log(m) {
    this.debug.log.push(`${this.elapsed().toFixed(0)}s ${m}`);
    if (this.debug.log.length > 12) this.debug.log.shift();
    console.log('[host]', m);
  }
  elapsed() {
    return nowS() - this.start;
  }
  event(text) {
    this.events.push({ at: nowS(), text });
    if (this.events.length > 12) this.events.shift();
  }
  fx(payload) {
    this.net.broadcast({ t: 'fx', ...payload });
  }
  toastAll(text) {
    this.net.broadcast({ t: 'toast', text });
  }
  alivePlayers() {
    return [...this.players.values()].filter((p) => p.alive);
  }
  avgSanity() {
    const a = this.alivePlayers();
    return a.length ? a.reduce((s, p) => s + p.sanity, 0) / a.length : 100;
  }
  hitRoom(room, amt) {
    for (const p of this.alivePlayers()) if (p.room === room) p.sanity = clamp(p.sanity - amt, 0, 100);
  }
  hitPlayer(id, amt) {
    const p = this.players.get(id);
    if (p?.alive) p.sanity = clamp(p.sanity - amt, 0, 100);
  }
  ctxForEngine() {
    const objectsInRoom = {};
    for (const o of Object.values(this.objects)) objectsInRoom[o.room] = (objectsInRoom[o.room] || 0) + 1;
    return {
      now: nowS(), gameStart: this.start, raiva: this.ghost.raiva, avgSanity: this.avgSanity(),
      hunting: this.ghost.hunting, lastHuntEnd: this.ghost.lastHuntEnd, cooldownUntil: this.cooldownUntil,
      ghostRoom: this.ghost.room, lights: this.lights,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, alive: p.alive, room: p.room })),
      objectsInRoom, bal: BAL,
    };
  }
  temps() {
    const t = {};
    const now = nowS();
    for (const r of ROOMS) {
      let base = r === this.ghost.room ? BAL.tempGhostRoom : BAL.tempBase;
      if (now < this.cold[r]) {
        const k = (this.cold[r] - now) / BAL.tempRecoverSecs;
        base = base - (base - BAL.tempCold) * clamp(k, 0, 1);
      }
      t[r] = Math.round(base * 10) / 10;
    }
    return t;
  }

  estadoParaLLM() {
    const h = huntCheck(this.ctxForEngine());
    const now = nowS();
    return {
      comodo_fantasma: this.ghost.room,
      raiva: Math.round(this.ghost.raiva),
      sanidade_media: Math.round(this.avgSanity()),
      tempo_partida_s: Math.round(this.elapsed()),
      cacada: { ativa: this.ghost.hunting, disponivel: h.ok, motivo: h.motivo },
      luzes: { ...this.lights },
      jogadores: [...this.players.values()].map((p) => ({
        nome: p.name, comodo: p.room, sanidade: Math.round(p.sanity), vivo: p.alive,
        escondido: p.hidden, lanterna: p.flash, ouve: canHear(this.ghost.room, p.room),
      })),
      eventos: this.events.map((e) => `há ${Math.round(now - e.at)}s: ${e.text}`),
    };
  }

  // ---------- mensagens dos jogadores ----------
  onMessage(id, msg) {
    const p = this.players.get(id);
    if (!p || this.over) return;
    switch (msg.t) {
      case 'pos': {
        if (!Array.isArray(msg.p) || msg.p.length !== 3) return;
        p.pos = msg.p.map(Number);
        p.yaw = Number(msg.yaw) || 0;
        p.flash = !!msg.flash;
        p.mic = clamp(Number(msg.mic) || 0, 0, 1);
        const room = roomAt(p.pos[0], p.pos[2]);
        if (room !== p.room && p.alive) {
          if (room === 'fora') this.event(`${p.name} saiu da casa`);
          else if (p.room === 'fora') this.event(`${p.name} entrou na casa`);
        }
        p.room = room;
        if (!!msg.hidden !== p.hidden) {
          p.hidden = !!msg.hidden;
          this.event(`${p.name} ${p.hidden ? 'se escondeu no armário' : 'saiu do armário'}`);
        }
        break;
      }
      case 'speech':
        this.onSpeech(p, String(msg.text || '').slice(0, 300), Number(msg.loud) || 0);
        break;
      case 'interact':
        this.onInteract(p, msg);
        break;
      case 'journal':
        this.journal = {
          nome: String(msg.nome || '').slice(0, 60),
          causa: msg.causa in CAUSES ? msg.causa : '',
          por: p.name,
        };
        this.net.broadcast({ t: 'journal', ...this.journal });
        break;
      case 'end':
        this.tryEnd(p);
        break;
      case 'debug':
        if (id === HOST_ID) this.onDebugCommand(msg.cmd);
        break;
    }
  }

  onSpeech(p, text, loud) {
    if (!text || !p.alive) return;
    const heard = p.room !== 'fora' && canHear(this.ghost.room, p.room);
    const alto = loud >= BAL.loudThreshold;
    this.debug.falasOuvidas.push(`${heard ? '👂' : '·'} ${p.name}${alto ? ' (alto)' : ''}: ${text}`);
    if (this.debug.falasOuvidas.length > 8) this.debug.falasOuvidas.shift();
    if (!heard) return;
    if (alto) {
      const inc = p.room === this.ghost.room ? BAL.loudAngerSameRoom : BAL.loudAngerNeighbor;
      this.ghost.raiva = clamp(this.ghost.raiva + inc, 0, 100);
    }
    this.brain.hear({ quem: p.name, comodo: p.room, texto: text, alto });
  }

  onInteract(p, msg) {
    if (!p.alive) return;
    if (msg.kind === 'switch' && ROOMS.includes(msg.room)) {
      this.lights[msg.room] = !this.lights[msg.room];
      const s = SWITCHES.find((w) => w.room === msg.room);
      this.fx({ kind: 'sfx', name: 'click', x: s.x, z: s.z });
      this.event(`${p.name} ${this.lights[msg.room] ? 'acendeu' : 'apagou'} a luz: ${ROOM_LABELS[msg.room]}`);
    } else if (msg.kind === 'door' && this.doors[msg.id]) {
      const d = this.doors[msg.id];
      const def = DOORS.find((x) => x.id === msg.id);
      if (d.locked) {
        this.net.sendTo(p.id, { t: 'toast', text: 'A porta está trancada!' });
        this.fx({ kind: 'sfx', name: 'knock', x: def.x, z: def.z });
        return;
      }
      d.open = !d.open;
      this.fx({ kind: 'sfx', name: 'door', x: def.x, z: def.z });
    }
  }

  tryEnd(p) {
    const alive = this.alivePlayers();
    if (!p.alive || p.room !== 'fora') {
      this.net.sendTo(p.id, { t: 'toast', text: 'Só dá para encerrar de dentro da van.' });
      return;
    }
    const inside = alive.filter((x) => x.room !== 'fora');
    if (inside.length) {
      this.net.sendTo(p.id, { t: 'toast', text: `Ainda tem gente na casa: ${inside.map((x) => x.name).join(', ')}` });
      return;
    }
    this.finish('investigação encerrada');
  }

  onDebugCommand(cmd) {
    if (cmd === 'hunt') {
      this.ghost.raiva = 100;
      this.ghost.lastHuntEnd = -1e9;
      this.start = Math.min(this.start, nowS() - BAL.huntGraceSecs);
      this.startHunt();
      this.log('caçada forçada pelo F4');
    } else if (cmd === 'think') {
      this.brain.call('silencio');
    } else if (cmd === 'raiva') {
      this.ghost.raiva = clamp(this.ghost.raiva + 20, 0, 100);
    }
  }

  // ---------- resposta da LLM ----------
  applyResponse(resp, gatilho) {
    if (this.over) return;
    const ev = evaluateResponse(resp, this.ctxForEngine());
    this.ghost.raiva = clamp(this.ghost.raiva + ev.raivaDelta, 0, 100);

    let whisperTarget = null;
    for (const a of ev.accepted) {
      this.cooldownUntil[a.tipo] = nowS() + (BAL.cooldowns[a.tipo] || 0);
      if (a.tipo === 'sussurrar') whisperTarget = a.targetId;
      this.applyAction(a, !!ev.fala);
    }

    if (ev.fala) {
      const g = this.ghost;
      if (whisperTarget) {
        this.net.sendTo(whisperTarget, { t: 'ghostSpeak', text: ev.fala, x: g.x, z: g.z, whisper: true, genero: this.ficha.genero });
        this.hitPlayer(whisperTarget, BAL.sanityWhisperHit);
        this.brain.said(ev.fala, this.players.get(whisperTarget)?.name);
      } else {
        this.net.broadcast({ t: 'ghostSpeak', text: ev.fala, x: g.x, z: g.z, whisper: false, genero: this.ficha.genero });
        for (const p of this.alivePlayers()) if (canHear(g.room, p.room)) this.hitPlayer(p.id, BAL.sanityVoiceHit);
        this.brain.said(ev.fala);
      }
    }

    this.debug.pensamento = ev.pensamento || '(vazio)';
    this.debug.fala = ev.fala;
    this.debug.gatilho = gatilho;
    this.debug.aceitas = ev.accepted.map((a) => `${a.tipo}(${a.alvo ?? ''})`);
    this.debug.recusadas = [
      ...ev.rejected.map((r) => `${r.tipo}(${r.alvo ?? ''}): ${r.motivo}`),
      ...this.debug.recusadas,
    ].slice(0, 8);
    this.debug.raivaDelta = ev.raivaDelta;
    this.debug.uso = this.brain.stats.ultimoUso;
    this.debug.modo = this.brain.stats.modo;
    this.debug.chamadas = this.brain.stats.chamadas;
    this.net.broadcast({ t: 'debug', debug: this.debug });
  }

  applyAction(a, hasFala) {
    const g = this.ghost;
    switch (a.tipo) {
      case 'mover': {
        g.room = a.alvo;
        [g.x, g.z] = randomPointInRoom(a.alvo);
        this.fx({ kind: 'sfx', name: 'steps', x: g.x, z: g.z });
        this.event(`você foi para: ${ROOM_LABELS[a.alvo]}`);
        break;
      }
      case 'apagar_luz':
        this.lights[a.alvo] = false;
        this.fx({ kind: 'lightOff', room: a.alvo });
        this.hitRoom(a.alvo, BAL.sanityEventHit);
        this.event(`você apagou a luz: ${ROOM_LABELS[a.alvo]}`);
        break;
      case 'piscar_lanterna':
        this.fx({ kind: 'flicker', target: a.targetId, secs: 2.5 });
        this.hitPlayer(a.targetId, BAL.sanityEventHit - 1);
        this.event(`você fez a lanterna de ${a.alvo} falhar`);
        break;
      case 'bater_porta': {
        const doors = doorsOfRoom(a.alvo).filter((d) => d.id !== 'frente' || !this.doors.frente.open);
        const d = doors.find((x) => this.doors[x.id].open) || pick(doors.length ? doors : doorsOfRoom(a.alvo));
        this.doors[d.id].open = false;
        this.fx({ kind: 'slam', door: d.id, x: d.x, z: d.z });
        for (const r of d.rooms) this.hitRoom(r, BAL.sanityEventHit);
        this.event(`você bateu a porta entre ${d.rooms.map((r) => ROOM_LABELS[r] || r).join(' e ')}`);
        break;
      }
      case 'jogar_objeto': {
        const ids = Object.entries(this.objects).filter(([, o]) => o.room === a.alvo).map(([id]) => id);
        if (!ids.length) break;
        const id = pick(ids);
        const [x, z] = randomPointInRoom(a.alvo, 0.6);
        const def = OBJECTS.find((o) => o.id === id);
        const to = [x, def.size[1] / 2, z];
        this.objects[id].pos = to;
        this.fx({ kind: 'throw', obj: id, to });
        this.hitRoom(a.alvo, BAL.sanityEventHit);
        this.event(`você arremessou um objeto: ${ROOM_LABELS[a.alvo]}`);
        break;
      }
      case 'sussurrar':
        if (!hasFala) {
          this.net.sendTo(a.targetId, { t: 'fx', kind: 'whisper' });
          this.hitPlayer(a.targetId, BAL.sanityWhisperHit);
        }
        this.event(`você sussurrou no ouvido de ${a.alvo}`);
        break;
      case 'tocar_temperatura':
        this.cold[a.alvo] = nowS() + BAL.tempRecoverSecs;
        this.fx({ kind: 'cold', room: a.alvo });
        this.hitRoom(a.alvo, 1);
        this.event(`você gelou o cômodo: ${ROOM_LABELS[a.alvo]}`);
        break;
      case 'iniciar_cacada':
        this.startHunt();
        break;
    }
  }

  // ---------- caçada ----------
  startHunt() {
    const g = this.ghost;
    if (g.hunting) return;
    g.hunting = true;
    g.huntMoveAt = nowS() + BAL.huntWarmupSecs;
    g.huntUntil = g.huntMoveAt + BAL.huntDurationSecs;
    g.targetId = null;
    [g.x, g.z] = randomPointInRoom(g.room);
    for (const d of Object.values(this.doors)) d.locked = true;
    this.doors.frente.open = false;
    this.fx({ kind: 'huntStart', x: g.x, z: g.z });
    this.event('você começou uma caçada');
    this.log('CAÇADA começou');
  }

  endHunt(reason) {
    const g = this.ghost;
    g.hunting = false;
    g.lastHuntEnd = nowS();
    g.raiva = clamp(g.raiva + BAL.huntRaivaAfter, 0, 100);
    const r = roomAt(g.x, g.z);
    g.room = r === 'fora' ? 'sala' : r;
    for (const d of Object.values(this.doors)) d.locked = false;
    this.fx({ kind: 'huntEnd' });
    this.event(`a caçada terminou (${reason})`);
    this.log(`caçada terminou: ${reason}`);
  }

  huntStep(dt) {
    const g = this.ghost;
    if (nowS() > g.huntUntil) return this.endHunt('tempo');
    if (nowS() < g.huntMoveAt) return; // aviso: parado, piscando

    // alvo: o vivo mais próximo dentro da casa que não esteja escondido
    // (escondido só é achado se fizer barulho com o fantasma perto)
    let best = null;
    let bestD = Infinity;
    for (const p of this.alivePlayers()) {
      if (p.room === 'fora') continue;
      const d = Math.hypot(p.pos[0] - g.x, p.pos[2] - g.z);
      if (p.hidden && !(p.mic >= BAL.loudThreshold && d < BAL.hiddenFoundLoudDist)) continue;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && best.id !== g.targetId) {
      g.targetId = best.id;
      if (best.hidden) this.log(`achou ${best.name} no armário pelo barulho`);
    }
    if (!best) {
      g.targetId = null;
      // vaga pela casa
      if (!g.wander || Math.hypot(g.wander[0] - g.x, g.wander[1] - g.z) < 0.5) g.wander = randomPointInRoom(pick(ROOMS));
      this.moveGhostToward(g.wander[0], g.wander[1], BAL.huntSpeed * 0.7 * dt);
      return;
    }
    const tx = best.hidden ? CLOSET.front[0] : best.pos[0];
    const tz = best.hidden ? CLOSET.front[1] : best.pos[2];
    const speed = roomAt(g.x, g.z) === best.room ? BAL.huntSpeedClose : BAL.huntSpeed;
    this.moveGhostToward(tx, tz, speed * dt);
    const dist = best.hidden ? Math.hypot(tx - g.x, tz - g.z) : Math.hypot(best.pos[0] - g.x, best.pos[2] - g.z);
    if (dist < BAL.huntKillDist + (best.hidden ? 0.3 : 0)) this.kill(best);
  }

  moveGhostToward(tx, tz, step) {
    const g = this.ghost;
    const pts = waypointsTo(g.x, g.z, tx, tz);
    let [wx, wz] = pts[0];
    let d = Math.hypot(wx - g.x, wz - g.z);
    if (d < 0.05 && pts[1]) {
      [wx, wz] = pts[1];
      d = Math.hypot(wx - g.x, wz - g.z);
    }
    if (d <= step) {
      g.x = wx;
      g.z = wz;
    } else {
      g.x += ((wx - g.x) / d) * step;
      g.z += ((wz - g.z) / d) * step;
    }
    const r = roomAt(g.x, g.z);
    if (r !== 'fora') g.room = r;
  }

  kill(p) {
    p.alive = false;
    p.hidden = false;
    this.fx({ kind: 'death', id: p.id, name: p.name, x: p.pos[0], z: p.pos[2] });
    this.event(`você pegou ${p.name}. ${p.name} morreu`);
    this.log(`${p.name} morreu`);
    this.endHunt(`pegou ${p.name}`);
    this.checkAllDead();
  }

  checkAllDead() {
    if (!this.over && this.players.size && !this.alivePlayers().length) this.finish('todos morreram');
  }

  finish(reason) {
    if (this.over) return;
    this.over = true;
    this.brain.stop();
    clearInterval(this.timer);
    const alive = this.alivePlayers();
    const nameOk = !!this.journal.nome && normalizeName(this.journal.nome) === normalizeName(this.ficha.nome);
    const causeOk = this.journal.causa === this.ficha.causa;
    const win = nameOk && causeOk && alive.length > 0;
    this.net.broadcast({
      t: 'gameOver', win, nameOk, causeOk, reason,
      journal: this.journal, ficha: this.ficha,
      vivos: alive.map((p) => p.name),
      mortos: [...this.players.values()].filter((p) => !p.alive).map((p) => p.name),
      minutos: Math.round(this.elapsed() / 60),
    });
  }

  // ---------- loop ----------
  tick() {
    const now = nowS();
    const dt = Math.min(0.5, now - this.lastTick);
    this.lastTick = now;
    if (this.over) return;
    const g = this.ghost;

    if (g.hunting) this.huntStep(dt);
    else this.brain.update();

    for (const p of this.alivePlayers()) {
      if (p.room === 'fora') continue;
      let drain = 0;
      if (!this.lights[p.room]) drain += BAL.sanityDarkDrain;
      if (p.room === g.room) drain += BAL.sanityGhostRoomDrain;
      if (g.hunting && Math.hypot(p.pos[0] - g.x, p.pos[2] - g.z) < 8) drain += BAL.sanityHuntSeeDrain;
      p.sanity = clamp(p.sanity - drain * dt, 0, 100);
    }

    if (now - this.lastSnap >= 0.1) {
      this.lastSnap = now;
      this.net.broadcast(this.snapshot());
    }
  }

  snapshot() {
    const g = this.ghost;
    return {
      t: 'snap',
      time: Math.round(this.elapsed()),
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, pos: p.pos, yaw: p.yaw, room: p.room,
        flash: p.flash, hidden: p.hidden, alive: p.alive, sanity: Math.round(p.sanity),
      })),
      lights: this.lights,
      doors: this.doors,
      ghost: { visible: g.hunting, x: g.x, z: g.z, hunting: g.hunting },
      temps: this.temps(),
      dbg: {
        raiva: Math.round(g.raiva),
        room: g.room,
        hunting: g.hunting,
        sanMedia: Math.round(this.avgSanity()),
        cacada: huntCheck(this.ctxForEngine()).motivo || 'disponível',
        log: this.debug.log,
        falasOuvidas: this.debug.falasOuvidas,
      },
    };
  }
}
