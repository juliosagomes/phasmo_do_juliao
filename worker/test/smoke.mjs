// Teste rápido do Worker rodando (local ou publicado), com a chave de verdade.
// Uso:  node worker/test/smoke.mjs                 (local, http://localhost:8787)
//       node worker/test/smoke.mjs https://...workers.dev
// Cria uma ficha e faz 3 chamadas de /ghost/think. A partir da 2ª, "cache_lido" deve ser > 0.
const BASE = (process.argv[2] || 'http://localhost:8787').replace(/\/$/, '');
const ORIGIN = 'http://localhost:5173';
const sala = 'TSTE';

async function post(path, body) {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} -> ${r.status} ${JSON.stringify(data)}`);
  return data;
}

const health = await fetch(BASE + '/health').then((r) => r.json());
console.log('modo do Worker:', health.modo, health.modelo || '');

const { ficha, uso } = await post('/ghost/create', { sala });
console.log('\nFICHA:', JSON.stringify(ficha, null, 2), '\nuso:', uso);

const estado = {
  comodo_fantasma: 'quarto', raiva: 30, sanidade_media: 75, tempo_partida_s: 140,
  cacada: { ativa: false, disponivel: false, motivo: 'raiva baixa' },
  luzes: { sala: true, cozinha: false, quarto: false, corredor: false },
  jogadores: [
    { nome: 'Ana', comodo: 'quarto', sanidade: 70, vivo: true, escondido: false, lanterna: true, ouve: true },
    { nome: 'Beto', comodo: 'corredor', sanidade: 80, vivo: true, escondido: false, lanterna: true, ouve: true },
  ],
  eventos: ['há 30s: Ana entrou na casa', 'há 12s: você apagou a luz: Quarto'],
};
const roteiro = [
  { quem: 'Ana', comodo: 'quarto', texto: 'tem alguém aqui? qual é o seu nome?', alto: false },
  { quem: 'Beto', comodo: 'corredor', texto: 'APARECE LOGO, SEU COVARDE', alto: true },
  { quem: 'Ana', comodo: 'quarto', texto: 'desculpa por ele, a gente só quer te ajudar. como você morreu?', alto: false },
];
const falas = [];
for (const linha of roteiro) {
  falas.push({ ...linha, ha_s: 0 });
  const r = await post('/ghost/think', { sala, ficha, gatilho: 'fala', estado, falas });
  console.log(`\n> ${linha.quem}: ${linha.texto}`);
  console.log(`  fantasma: ${r.fala ?? '(silêncio)'}  ações: ${JSON.stringify(r.acoes)}  Δraiva: ${r.raiva_delta}`);
  console.log(`  pensamento: ${r.pensamento}`);
  console.log(`  uso: ${JSON.stringify(r.uso)}`);
  if (r.fala) falas.push({ quem: 'Fantasma', texto: r.fala, ha_s: 0 });
  for (const f of falas) f.ha_s += 8;
}
