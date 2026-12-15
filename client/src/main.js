// Ponto de entrada: lobby (criar/entrar na sala) e início da partida.
import { hostRoom, joinRoom, HOST_ID } from './net/peer.js';
import { createFicha, workerHealth } from './ghost/brain.js';
import { HostGame } from './game/host.js';
import { ClientGame } from './game/client.js';
import { initAudio } from './audio/ambience.js';
import { createLobbyBackdrop } from './ui/lobby-bg.js';

const $ = (id) => document.getElementById(id);
const nameIn = $('in-name');
const codeIn = $('in-code');
const errEl = $('lobby-error');

// Celular e tablet: o jogo usa teclado, mouse e pointer lock, então avisa para abrir no computador.
function isMobile() {
  if (navigator.userAgentData?.mobile) return true;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true; // iPad se apresenta como Mac
  return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
}
const mobile = isMobile();
// No celular a casa 3D do fundo pesa à toa: fica só o fundo escuro.
let backdrop = mobile ? null : createLobbyBackdrop();
if (mobile) {
  $('lobby-home').hidden = true;
  $('lobby-mobile').hidden = false;
  $('btn-copy-link').onclick = async () => {
    const b = $('btn-copy-link');
    try {
      await navigator.clipboard.writeText(location.href);
      b.textContent = 'Link copiado';
    } catch {
      if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(() => {});
      else b.textContent = location.href;
    }
  };
  $('btn-mobile-anyway').onclick = () => {
    $('lobby-mobile').hidden = true;
    $('lobby-home').hidden = false;
  };
}

nameIn.value = localStorage.getItem('phasmo-nome') || '';
codeIn.addEventListener('input', () => (codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z]/g, '')));
const params = new URLSearchParams(location.search);
if (params.get('sala')) codeIn.value = params.get('sala').toUpperCase();

function myName() {
  const n = nameIn.value.trim().replace(/\s+/g, ' ');
  if (!n) throw new Error('Digite seu nome');
  localStorage.setItem('phasmo-nome', n);
  return n;
}

function setError(e) {
  errEl.textContent = e ? String(e.message || e) : '';
}

function busy(on) {
  for (const b of document.querySelectorAll('#lobby button')) b.disabled = on;
}

function showWait(code, isHost) {
  $('lobby-home').hidden = true;
  $('lobby-wait').hidden = false;
  $('room-code').textContent = code;
  $('btn-start').hidden = !isHost;
  $('wait-msg').hidden = isHost;
}

function renderPlayers(list) {
  $('player-list').innerHTML = list.map((p) => `<li>${p.name.replace(/</g, '&lt;')}${p.id === HOST_ID ? ' (host)' : ''}</li>`).join('');
}

function startGame(net, roster, name, host, look) {
  $('lobby').hidden = true;
  backdrop?.dispose();
  backdrop = null;
  window.game = new ClientGame({ net, roster, myName: name, host, look });
}

// ---------- host ----------
$('btn-create').onclick = async () => {
  setError();
  let name;
  try {
    name = myName();
  } catch (e) {
    return setError(e);
  }
  initAudio();
  busy(true);
  try {
    const net = await hostRoom();
    const roster = new Map([[HOST_ID, name]]);
    const list = () => [...roster].map(([id, n]) => ({ id, name: n }));
    const update = () => {
      renderPlayers(list());
      net.broadcast({ t: 'lobby', players: list() });
    };
    net.onFromClient((id, msg) => {
      if (msg.t === 'hello' && !roster.has(id) && net.acceptingPlayers) {
        let n = String(msg.name || 'Jogador').slice(0, 14);
        while ([...roster.values()].includes(n)) n += '2';
        roster.set(id, n);
        update();
      }
    });
    net.onLeave((id) => {
      if (net.acceptingPlayers && roster.delete(id)) update();
    });
    showWait(net.code, true);
    update();
    busy(false);

    const health = await workerHealth();
    $('worker-status').textContent = health
      ? `Fantasma: ${health.modo === 'teste' ? 'modo de teste (sem chave da API)' : `${health.modo === 'claude' ? 'Claude' : 'Gemini'} (${health.modelo})`}`
      : 'Não achei o Worker do fantasma. Ele está rodando? (npm run dev)';

    $('btn-start').onclick = async () => {
      setError();
      $('btn-start').disabled = true;
      $('btn-start').textContent = 'Invocando o fantasma…';
      try {
        const { ficha } = await createFicha(net.code);
        net.acceptingPlayers = false;
        const r = list();
        const host = new HostGame(net, r, ficha);
        window.hostGame = host;
        // aparência do fantasma (criança, mulher...) para todo mundo desenhar igual
        const look = { genero: ficha.genero, idade: ficha.idade };
        net.broadcast({ t: 'start', roster: r, look });
        startGame(net, r, name, host, look);
      } catch (e) {
        setError(`Não consegui invocar o fantasma: ${e.message}`);
        $('btn-start').disabled = false;
        $('btn-start').textContent = 'Começar';
      }
    };
  } catch (e) {
    busy(false);
    setError(e);
  }
};

// ---------- convidado ----------
$('btn-join').onclick = async () => {
  setError();
  let name;
  try {
    name = myName();
  } catch (e) {
    return setError(e);
  }
  const code = codeIn.value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) return setError('O código tem 4 letras');
  initAudio();
  busy(true);
  try {
    const net = await joinRoom(code);
    let started = false;
    net.onFromHost((msg) => {
      if (msg.t === 'lobby') renderPlayers(msg.players);
      else if (msg.t === 'recusado') {
        setError(`Entrada recusada: ${msg.motivo}`);
        $('lobby-home').hidden = false;
        $('lobby-wait').hidden = true;
      } else if (msg.t === 'start' && !started) {
        started = true;
        startGame(net, msg.roster, name, null, msg.look || {});
      }
    });
    net.onLost(() => {
      if (!started) {
        setError('A conexão com o host caiu');
        $('lobby-home').hidden = false;
        $('lobby-wait').hidden = true;
      }
    });
    net.toHost({ t: 'hello', name });
    showWait(code, false);
  } catch (e) {
    setError(e);
  } finally {
    busy(false);
  }
};
