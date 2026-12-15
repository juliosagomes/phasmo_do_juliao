// Fantasma falso, usado quando não há ANTHROPIC_API_KEY. Serve para testar o jogo sem gastar.
import { ROOMS, ADJACENCY } from '../../shared/game-defs.js';

const FICHAS = [
  {
    nome: 'Antônio Ribeiro',
    genero: 'masculino',
    idade: 9,
    ano_morte: 1957,
    causa: 'afogamento',
    causa_detalhe: 'Caiu no poço do quintal tentando pegar a bola, numa tarde de chuva.',
    personalidade: 'Uma criança desconfiada que quer brincar, mas tem medo de adultos. Fala pouco, repete palavras e ri quando assusta alguém.',
    manias: ['odeia quando falam de água ou de chuva', 'se acalma quando alguém pergunta da bola'],
    lembrancas: ['a vó me chamava de Tonico', 'a bola vermelha caiu lá embaixo', 'estava tão frio e escuro'],
  },
  {
    nome: 'Leonor Duarte',
    genero: 'feminino',
    idade: 71,
    ano_morte: 1984,
    causa: 'envenenamento',
    causa_detalhe: 'Tomou o chá que o sobrinho preparou na cozinha, de olho na herança.',
    personalidade: 'Uma senhora formal e amarga que exige respeito. Trata todos como visitas mal-educadas.',
    manias: ['fica furiosa quando alguém fala palavrão', 'gosta quando pedem licença antes de entrar'],
    lembrancas: ['o chá estava amargo naquela noite', 'meu sobrinho sorria demais', 'dona Leo, me chamavam na rua'],
  },
];

export function mockFicha() {
  return FICHAS[Math.floor(Math.random() * FICHAS.length)];
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Próximo cômodo no caminho mais curto de a até b (busca em largura na vizinhança).
function nextStep(a, b) {
  if (a === b) return b;
  const prev = { [a]: null };
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of ADJACENCY[cur] || []) {
      if (n in prev) continue;
      prev[n] = cur;
      if (n === b) {
        let step = n;
        while (prev[step] !== a) step = prev[step];
        return step;
      }
      queue.push(n);
    }
  }
  return a;
}

export function mockThink(body) {
  const e = body.estado || {};
  const ficha = body.ficha || FICHAS[0];
  const raiva = Number(e.raiva) || 0;
  const aqui = ROOMS.includes(e.comodo_fantasma) ? e.comodo_fantasma : 'corredor';
  const ultima = (body.falas || []).filter((f) => f.quem !== 'Fantasma').slice(-1)[0];
  const texto = (ultima?.texto || '').toLowerCase();
  const vivos = (e.jogadores || []).filter((j) => j.vivo && j.comodo !== 'fora');

  const r = { fala: null, acoes: [], raiva_delta: 0, pensamento: '(modo de teste) ' };

  if (body.gatilho === 'fala' && ultima) {
    if (ultima.alto || /sai|some|idiota|burro/.test(texto)) {
      r.fala = pick(['Silêncio.', 'Saiam da minha casa.', ultima.quem + '...']);
      r.acoes.push({ tipo: 'bater_porta', alvo: aqui });
      r.raiva_delta = 10;
      r.pensamento += 'gritaram comigo';
    } else if (/nome|quem (é|e) voc/.test(texto)) {
      r.fala = pick(['Por que quer saber?', `Começa com ${ficha.nome[0]}...`, null, ficha.lembrancas[0]]);
      r.raiva_delta = -2;
      r.pensamento += 'perguntaram meu nome';
    } else if (/morr|morte|aconteceu/.test(texto)) {
      r.fala = pick([ficha.lembrancas[1], ficha.lembrancas[2], 'Não quero lembrar.']);
      r.acoes.push({ tipo: 'tocar_temperatura', alvo: aqui });
      r.pensamento += 'falaram da minha morte';
    } else {
      r.fala = pick([null, ultima.quem, 'Estou aqui.', 'Mais perto.']);
      if (Math.random() < 0.25) r.acoes.push({ tipo: 'aparecer', alvo: null });
      else if (Math.random() < 0.5) r.acoes.push({ tipo: 'piscar_lanterna', alvo: ultima.quem });
      r.pensamento += 'alguém falou comigo';
    }
  } else {
    r.raiva_delta = 1;
    if (raiva > 70) {
      r.acoes.push({ tipo: 'iniciar_cacada', alvo: null });
      r.fala = 'Agora.';
      r.pensamento += 'estou furioso';
    } else if (vivos.length && Math.random() < 0.6) {
      const alvo = pick(vivos);
      const destino = ROOMS.includes(alvo.comodo) ? nextStep(aqui, alvo.comodo) : aqui;
      r.acoes.push({ tipo: 'mover', alvo: destino });
      r.acoes.push(pick([
        { tipo: 'apagar_luz', alvo: destino },
        { tipo: 'jogar_objeto', alvo: destino },
        { tipo: 'tocar_temperatura', alvo: destino },
      ]));
      r.pensamento += `indo atrás de ${alvo.nome}`;
    } else {
      r.acoes.push({ tipo: 'nada', alvo: null });
      r.pensamento += 'esperando';
    }
  }
  return r;
}
