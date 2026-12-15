// O jogo visto por um jogador (inclusive o host). Renderiza, lê controles, aplica efeitos
// e manda posição/fala/interações para o host.
import * as THREE from 'three';
import { buildHouse } from '../world/house.js';
import { createGhostMesh } from '../world/ghost-mesh.js';
import { createControls } from '../player/controls.js';
import { createFlashlight } from '../player/flashlight.js';
import { createRemotePlayers } from '../player/remote-players.js';
import { roomAt, SPAWNS, EYE_H, CLOSET, SWITCHES } from '../world/rooms.js';
import { canHear, CAUSES } from '../../../shared/game-defs.js';

import {
  initAudio, audioCtx, play, setListener, spatial, startDrone, setDroneIntensity, setHeartbeat,
} from '../audio/ambience.js';
import { createMicLevel } from '../audio/mic-level.js';
import { createSpeechInput } from '../audio/speech-input.js';
import { createGhostVoice } from '../audio/ghost-voice.js';
import { createHud } from '../ui/hud.js';
import { createJournal } from '../ui/journal.js';
import { createDebugPanel } from '../ui/debug-panel.js';

const $ = (id) => document.getElementById(id);

export class ClientGame {
  constructor({ net, roster, myName, host }) {
    this.net = net;
    this.myId = net.myId;
    this.host = host; // HostGame, só no host
    this.alive = true;
    this.hidden = false;
    this.sanity = 100;
    this.temps = {};
    this.hunting = false;
    this.ghostPos = { x: 0, z: 0 };
    this.lightHoldUntil = {};
    this.ended = false;

    this.initThree();
    const idx = Math.max(0, roster.findIndex((r) => r.id === this.myId));
    const [sx, sz] = SPAWNS[idx % SPAWNS.length];
    this.camera.position.set(sx, EYE_H, sz);
    this.camera.rotation.set(0, Math.PI / 2, 0, 'YXZ');

    this.hud = createHud();
    this.hud.show();
    this.journal = createJournal({
      onSave: (j) => {
        net.toHost({ t: 'journal', ...j });
        this.hud.toast('Diário atualizado');
      },
      onEnd: () => net.toHost({ t: 'end' }),
      onClose: () => {},
    });
    this.debugPanel = createDebugPanel({ isHost: !!host, getFicha: () => host?.ficha });

    this.initAudio();
    this.bindKeys();
    net.onFromHost((msg) => this.onHostMessage(msg));
    net.onLost?.(() => {
      if (!this.ended) this.showEnd({ lost: true });
    });

    this.lastSend = 0;
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    $('pause').hidden = false;
  }

  initThree() {
    const canvas = $('view');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04050a);
    scene.fog = new THREE.FogExp2(0x04050a, 0.085);
    scene.add(new THREE.HemisphereLight(0x303a5a, 0x0a0806, 0.5));
    const moon = new THREE.DirectionalLight(0x8090c0, 1.1);
    moon.position.set(30, 20, 10);
    scene.add(moon);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 80);
    this.house = buildHouse(scene);
    this.ghost = createGhostMesh(scene);
    this.remotes = createRemotePlayers(scene);
    this.controls = createControls(this.camera, canvas);
    this.flashlight = createFlashlight(this.camera, scene);
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.3;

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    canvas.addEventListener('click', () => this.tryLock());
    $('pause').addEventListener('click', () => this.tryLock());
    this.controls.plc.addEventListener('lock', () => ($('pause').hidden = true));
    this.controls.plc.addEventListener('unlock', () => {
      if (!this.journal.open && this.hud.typeBox.hidden && !this.ended) $('pause').hidden = false;
    });
  }

  tryLock() {
    if (this.ended || this.journal?.open || !this.hud.typeBox.hidden) return;
    initAudio();
    this.controls.lock();
  }

  async initAudio() {
    initAudio();
    startDrone();
    this.voice = createGhostVoice('webspeech');
    this.speech = createSpeechInput({
      onPhrase: (text) => this.sendSpeech(text, this.mic ? this.mic.peak(5000) : 0),
      onState: () => {},
    });
    // não deixar o mic ouvir a voz do fantasma
    this.voice.onStart(() => this.speech.pause());
    this.voice.onEnd(() => setTimeout(() => this.speech.resume(), 300));
    try {
      this.mic = await createMicLevel(audioCtx());
    } catch (err) {
      console.warn('[mic] sem microfone:', err?.message);
      this.hud.toast('Sem microfone: use T para digitar');
    }
    if (this.speech.supported) this.speech.start();
    else this.hud.toast('Este navegador não reconhece fala. Use Chrome/Edge ou digite com T.');
  }

  sendSpeech(text, loud) {
    if (!this.alive) {
      this.hud.toast('Os mortos não falam com o fantasma');
      return;
    }
    this.hud.myLine(text);
    this.net.toHost({ t: 'speech', text, loud });
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (this.ended) return;
      const typing = document.activeElement === this.hud.typeBox;
      if (typing) {
        if (e.code === 'Enter') {
          const text = this.hud.typeBox.value.trim();
          if (text) {
            const letters = text.replace(/[^a-zA-ZÀ-ú]/g, '');
            const shout = (letters.length >= 3 && letters === letters.toUpperCase()) || /!!\s*$/.test(text);
            this.sendSpeech(text, shout ? 0.6 : 0.05);
          }
          this.closeTypeBox();
        } else if (e.code === 'Escape') this.closeTypeBox();
        return;
      }
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (e.code === 'Escape' && this.journal.open) this.toggleJournal();
        return;
      }
      switch (e.code) {
        case 'KeyF':
          if (this.alive && !this.hidden) {
            this.flashlight.toggle();
            play('click', { vol: 0.5 });
          }
          break;
        case 'KeyE':
          this.interact();
          break;
        case 'KeyJ':
          this.toggleJournal();
          break;
        case 'Escape':
          if (this.journal.open) this.toggleJournal();
          break;
        case 'KeyT':
          e.preventDefault();
          this.openTypeBox();
          break;
        case 'KeyM':
          this.speech.setMuted(!this.speech.muted);
          this.hud.toast(this.speech.muted ? 'Microfone mudo' : 'Microfone ligado');
          break;
        case 'F3':
          e.preventDefault();
          this.debugPanel.toggle();
          break;
        case 'F4':
        case 'F6':
        case 'F7':
          if (this.host) {
            e.preventDefault();
            this.net.toHost({ t: 'debug', cmd: { F4: 'hunt', F6: 'think', F7: 'raiva' }[e.code] });
          }
          break;
        case 'F8':
          if (this.host) {
            e.preventDefault();
            this.debugPanel.toggleFicha();
          }
          break;
      }
    });
  }

  openTypeBox() {
    this.hud.typeBox.hidden = false;
    this.hud.typeBox.value = '';
    this.controls.unlock();
    setTimeout(() => this.hud.typeBox.focus(), 0);
  }
  closeTypeBox() {
    this.hud.typeBox.blur();
    this.hud.typeBox.hidden = true;
    this.tryLock();
  }
  toggleJournal() {
    if (this.journal.open) {
      this.journal.hide();
      this.tryLock();
    } else {
      this.journal.show();
      this.controls.unlock();
      $('pause').hidden = true;
    }
  }

  // ---------- interação (E) ----------
  findInteractable() {
    if (!this.alive) return null;
    if (this.hidden) return { kind: 'closet' };
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hit = this.raycaster.intersectObjects(this.house.interactables, false)[0];
    if (!hit) return null;
    const u = hit.object.userData;
    if (u.kind === 'closet') {
      const p = this.camera.position;
      if (Math.hypot(p.x - CLOSET.front[0], p.z - CLOSET.front[1]) > 1.4) return null;
    }
    return u;
  }

  hintFor(u) {
    if (!u) return '';
    if (u.kind === 'switch') return `E · ${this.lights?.[u.room] ? 'apagar' : 'acender'} a luz`;
    if (u.kind === 'door') return `E · ${this.doors?.[u.id]?.open ? 'fechar' : 'abrir'} a porta`;
    if (u.kind === 'closet') return this.hidden ? 'E · sair do armário' : 'E · esconder no armário';
    return '';
  }

  interact() {
    const u = this.findInteractable();
    if (!u) return;
    if (u.kind === 'closet') {
      this.setHidden(!this.hidden);
      return;
    }
    this.net.toHost({ t: 'interact', ...u });
  }

  setHidden(h) {
    this.hidden = h;
    this.hud.setCloset(h);
    play('door', { vol: 0.4 });
    if (h) {
      this.preHide = { yaw: this.camera.rotation.y };
      this.camera.position.set(CLOSET.inside[0], EYE_H, CLOSET.inside[1]);
      this.camera.rotation.set(0, Math.PI, 0, 'YXZ');
      this.flashlight.set(false);
    } else {
      this.camera.position.set(CLOSET.exit[0], EYE_H, CLOSET.exit[1]);
    }
  }

  // ---------- mensagens do host ----------
  onHostMessage(msg) {
    switch (msg.t) {
      case 'snap':
        this.applySnap(msg);
        break;
      case 'fx':
        this.applyFx(msg);
        break;
      case 'ghostSpeak':
        this.onGhostSpeak(msg);
        break;
      case 'toast':
        this.hud.toast(msg.text);
        break;
      case 'journal':
        this.journal.update(msg);
        if (msg.por) this.hud.toast(`${msg.por} atualizou o diário`);
        break;
      case 'debug':
        this.debugPanel.setBrain(msg.debug);
        break;
      case 'gameOver':
        this.showEnd(msg);
        break;
    }
  }

  applySnap(s) {
    const now = performance.now() / 1000;
    this.lights = s.lights;
    this.doors = s.doors;
    for (const [room, on] of Object.entries(s.lights)) {
      if (!on && now < (this.lightHoldUntil[room] || 0)) continue; // deixa piscar antes de apagar
      this.house.setLight(room, on);
    }
    for (const [id, d] of Object.entries(s.doors)) this.house.setDoorOpen(id, d.open);
    this.remotes.sync(s.players, this.myId);
    this.ghost.setTarget(s.ghost.x, s.ghost.z, s.ghost.visible);
    this.ghostPos = { x: s.ghost.x, z: s.ghost.z };
    this.hunting = s.ghost.hunting;
    this.temps = s.temps;
    const me = s.players.find((p) => p.id === this.myId);
    if (me) {
      this.sanity = me.sanity;
      if (this.alive && !me.alive) this.die();
    }
    this.debugPanel.setSnap(s.dbg);
  }

  applyFx(f) {
    const now = performance.now() / 1000;
    switch (f.kind) {
      case 'sfx':
        play(f.name, { x: f.x, z: f.z });
        break;
      case 'lightOff': {
        this.lightHoldUntil[f.room] = now + 0.8;
        this.house.flickerLight(f.room, 0.8);
        const s = SWITCHES.find((w) => w.room === f.room);
        play('buzz', { x: s.x, z: s.z });
        break;
      }
      case 'flicker':
        if (f.target === this.myId) this.flashlight.flicker(f.secs);
        else this.remotes.flicker(f.target, f.secs);
        break;
      case 'slam':
        this.house.slamDoor(f.door);
        play('slam', { x: f.x, z: f.z, range: 20 });
        break;
      case 'throw': {
        this.house.throwObject(f.obj, f.to, 0.7);
        setTimeout(() => play('crash', { x: f.to[0], z: f.to[2] }), 700);
        break;
      }
      case 'cold':
        if (this.myRoom === f.room) play('breath', { vol: 0.8 });
        break;
      case 'whisper':
        play('whisper', { vol: 1.3 });
        play('sting', { vol: 0.5 });
        break;
      case 'huntStart':
        play('sting', { vol: 1 });
        if (this.alive) setHeartbeat(true);
        this.hud.toast('Algo mudou na casa…');
        break;
      case 'huntEnd':
        setHeartbeat(false);
        this.flashlight.setDead(false);
        break;
      case 'death':
        if (f.id !== this.myId) {
          play('scream', { x: f.x, z: f.z, range: 30 });
          this.hud.toast(`${f.name} morreu`);
        }
        break;
    }
  }

  onGhostSpeak(m) {
    let vol;
    if (m.whisper) vol = 1;
    else if (!this.alive) vol = 0.6;
    else {
      const s = spatial(m.x, m.z, 13);
      const myRoom = this.myRoom;
      const ghostRoom = roomAt(m.x, m.z);
      vol = myRoom === 'fora' ? 0 : canHear(ghostRoom, myRoom) ? Math.max(0.25, s.gain) : s.gain;
    }
    if (vol < 0.05) return;
    this.hud.subtitle(m.text, vol, m.whisper);
    this.voice.speak(m.text, { volume: vol, whisper: m.whisper, genero: m.genero });
    if (m.whisper) play('whisper', { vol: 1 });
  }

  die() {
    this.alive = false;
    this.hidden = false;
    this.hud.setCloset(false);
    this.flashlight.set(false);
    setHeartbeat(false);
    play('scream', { vol: 1 });
    this.hud.flashRed();
    this.hud.toast('Você morreu. Agora é espectador (voe com WASD, Espaço e C).');
    this.camera.position.y = 2.2;
  }

  showEnd(m) {
    this.ended = true;
    this.controls.unlock();
    setHeartbeat(false);
    $('pause').hidden = true;
    this.journal.hide();
    const go = $('gameover');
    go.hidden = false;
    if (m.lost) {
      $('go-title').textContent = 'Conexão perdida';
      $('go-body').innerHTML = '<p>A conexão com o host caiu.</p>';
      return;
    }
    const f = m.ficha;
    const mark = (ok) => (ok ? '<span class="ok">✔</span>' : '<span class="nok">✘</span>');
    $('go-title').textContent = m.win ? 'Vocês venceram' : 'Vocês perderam';
    $('go-body').innerHTML = `
      <p>${m.reason}. ${m.minutos} min de investigação.</p>
      <p>${mark(m.nameOk)} Nome no diário: <b>${m.journal.nome || '(vazio)'}</b><br>
         ${mark(m.causeOk)} Causa no diário: <b>${CAUSES[m.journal.causa] || '(vazio)'}</b></p>
      <p>O fantasma era <b>${f.nome}</b>, ${f.idade} anos, morto em ${f.ano_morte}: ${CAUSES[f.causa]}.<br>
         <i>${f.causa_detalhe}</i></p>
      <p>${f.personalidade}</p>
      <p>Manias: ${f.manias.join('; ')}</p>
      <p>Vivos: ${m.vivos.join(', ') || 'ninguém'} · Mortos: ${m.mortos.join(', ') || 'ninguém'}</p>`;
    $('go-again').onclick = () => location.reload();
  }

  // ---------- loop ----------
  loop() {
    if (this.ended && this.stopped) return;
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const now = performance.now() / 1000;
    const cam = this.camera;

    const colliders = this.house.colliders(this.doors);
    this.controls.update(dt, colliders, { frozen: this.hidden || this.ended, noclip: !this.alive });

    const euler = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ');
    this.myRoom = roomAt(cam.position.x, cam.position.z);
    setListener(cam.position.x, cam.position.z, euler.y);

    // lanterna falha perto do fantasma durante a caçada
    const dGhost = Math.hypot(cam.position.x - this.ghostPos.x, cam.position.z - this.ghostPos.z);
    this.flashlight.setDead(this.hunting && dGhost < 10);
    if (this.hunting) {
      const gr = roomAt(this.ghostPos.x, this.ghostPos.z);
      if (gr !== 'fora') this.house.flickerLight(gr, 0.3);
    }
    this.flashlight.update(now);
    this.house.update(dt, now);
    this.ghost.update(dt, cam.position);
    this.remotes.update(dt, now);

    // HUD
    const temp = this.temps[this.myRoom];
    this.hud.setRoom(this.myRoom, temp, !this.alive);
    this.hud.setSanity(this.sanity);
    this.hud.setFrost(this.alive && temp !== undefined && temp < 6);
    this.hud.setHint(this.hintFor(this.findInteractable()));
    this.hud.setMic(this.speech ? this.speech.state : '...', this.mic ? this.mic.level : 0);
    setDroneIntensity(1 - this.sanity / 100 + (this.hunting ? 0.5 : 0));

    if (now - this.lastSend > 1 / 15) {
      this.lastSend = now;
      this.net.toHost({
        t: 'pos',
        p: [cam.position.x, cam.position.y, cam.position.z],
        yaw: euler.y,
        flash: this.flashlight.on,
        hidden: this.hidden,
        mic: this.mic && !this.speech?.muted ? this.mic.level : 0,
      });
    }

    this.renderer.render(this.scene, cam);
  }
}

