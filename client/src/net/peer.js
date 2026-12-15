import Peer from 'peerjs';

// O host cria um peer com id fixo derivado do código da sala; os convidados conectam nele.
// Toda mensagem passa pelo host, que é a autoridade do jogo.
const PREFIX = 'phasmojuliao-v1-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O para não confundir
export const MAX_PLAYERS = 4;
export const HOST_ID = 'host';

export function randomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  return s;
}

function openPeer(id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
    const fail = (err) => {
      peer.destroy();
      reject(err);
    };
    peer.once('open', () => {
      peer.off('error', fail);
      resolve(peer);
    });
    peer.once('error', fail);
  });
}

class Net {
  constructor(isHost, myId, code) {
    this.isHost = isHost;
    this.myId = myId;
    this.code = code;
    this.conns = new Map();
    this._fromHost = [];
    this._fromClient = [];
    this._leave = [];
    this._lost = [];
  }
  onFromHost(fn) { this._fromHost.push(fn); }
  onFromClient(fn) { this._fromClient.push(fn); }
  onLeave(fn) { this._leave.push(fn); }
  onLost(fn) { this._lost.push(fn); }

  _emitFromHost(msg) { for (const f of this._fromHost) f(msg); }
  _emitFromClient(id, msg) { for (const f of this._fromClient) f(id, msg); }

  // Do jogador local para o host.
  toHost(msg) {
    if (this.isHost) queueMicrotask(() => this._emitFromClient(HOST_ID, msg));
    else if (this.hostConn?.open) this.hostConn.send(msg);
  }
  // Do host para todos (inclusive o próprio host como jogador).
  broadcast(msg) {
    if (!this.isHost) return;
    for (const c of this.conns.values()) if (c.open) c.send(msg);
    queueMicrotask(() => this._emitFromHost(msg));
  }
  sendTo(id, msg) {
    if (!this.isHost) return;
    if (id === HOST_ID) queueMicrotask(() => this._emitFromHost(msg));
    else this.conns.get(id)?.send(msg);
  }
  kick(id) {
    this.conns.get(id)?.close();
  }
  destroy() {
    this.peer?.destroy();
  }
}

export async function hostRoom() {
  let peer = null;
  let code = '';
  for (let tries = 0; tries < 6 && !peer; tries++) {
    code = randomCode();
    try {
      peer = await openPeer(PREFIX + code);
    } catch (err) {
      if (err?.type !== 'unavailable-id') throw err;
    }
  }
  if (!peer) throw new Error('não consegui criar a sala, tente de novo');

  const net = new Net(true, HOST_ID, code);
  net.peer = peer;
  net.acceptingPlayers = true;
  peer.on('connection', (conn) => {
    // Decide uma vez se o convidado entra (no open ou na primeira mensagem, o que vier antes).
    const admit = () => {
      if (conn._decided) return conn._admitted;
      conn._decided = true;
      if (net.conns.size >= MAX_PLAYERS - 1 || !net.acceptingPlayers) {
        conn.send({ t: 'recusado', motivo: net.acceptingPlayers ? 'sala cheia' : 'a partida já começou' });
        setTimeout(() => conn.close(), 300);
        return (conn._admitted = false);
      }
      net.conns.set(conn.peer, conn);
      return (conn._admitted = true);
    };
    conn.on('open', admit);
    conn.on('data', (msg) => {
      if (admit() && msg && typeof msg === 'object') net._emitFromClient(conn.peer, msg);
    });
    conn.on('close', () => {
      if (net.conns.delete(conn.peer)) for (const f of net._leave) f(conn.peer);
    });
  });
  peer.on('disconnected', () => peer.reconnect());
  return net;
}

export async function joinRoom(code) {
  const peer = await openPeer(null);
  const net = new Net(false, peer.id, code);
  net.peer = peer;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sala não encontrada (tempo esgotado)')), 10000);
    peer.on('error', (err) => {
      if (err?.type === 'peer-unavailable') {
        clearTimeout(timer);
        reject(new Error('sala não encontrada'));
      }
    });
    const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      clearTimeout(timer);
      net.hostConn = conn;
      resolve();
    });
    conn.on('data', (msg) => net._emitFromHost(msg));
    conn.on('close', () => {
      for (const f of net._lost) f();
    });
  });
  return net;
}
