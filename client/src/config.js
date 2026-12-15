// Endereço do Worker. Em produção vem de VITE_WORKER_URL (ver README).
export const WORKER_URL = (import.meta.env?.VITE_WORKER_URL || 'http://localhost:8787').replace(/\/$/, '');

// Números de balanceamento. Mexa à vontade.
export const BAL = {
  // Movimento
  walkSpeed: 2.3,
  sprintSpeed: 3.8,
  staminaSecs: 4,

  // Sanidade (pontos por segundo e por evento)
  sanityDarkDrain: 0.12, // cômodo com luz apagada
  sanityGhostRoomDrain: 0.1, // a mais, se estiver no mesmo cômodo do fantasma
  sanityHuntSeeDrain: 0.8, // vendo o fantasma caçar a menos de 8 m
  sanityEventHit: 4, // evento do fantasma no seu cômodo
  sanityWhisperHit: 7, // sussurro no seu ouvido
  sanityVoiceHit: 2, // ouvir a voz do fantasma por perto
  sanityAppearHit: 6, // ver o fantasma aparecer no seu cômodo

  // Fantasma
  thinkTickSecs: 25, // chamada "de silêncio" se nada aconteceu
  speechDebounceMs: 1200, // junta falas próximas numa chamada só
  minCallGapMs: 2500,
  loudThreshold: 0.22, // volume do mic (0..1) a partir do qual conta como grito
  loudAngerSameRoom: 3,
  loudAngerNeighbor: 1,
  hearMaxDist: 11, // além de cômodo vizinho, precisa estar a menos disso (m) para o fantasma ouvir
  appearSecs: 3.5, // quanto tempo dura uma aparição

  // Caçada
  huntMinRaiva: 70,
  huntMaxSanity: 40,
  huntGapSecs: 60,
  huntGraceSecs: 60, // sem caçadas no primeiro minuto
  huntDurationSecs: 25,
  huntWarmupSecs: 3, // no começo o fantasma aparece parado, piscando: hora de correr
  huntSpeed: 1.9,
  huntSpeedClose: 2.5, // quando o alvo está no mesmo cômodo
  huntKillDist: 0.75,
  huntRaivaAfter: -25,
  hiddenFoundLoudDist: 4, // falar alto no armário com o fantasma a menos disso entrega você

  // Ações: espera mínima (s) entre usos do mesmo tipo
  cooldowns: {
    mover: 8,
    apagar_luz: 20,
    piscar_lanterna: 12,
    bater_porta: 15,
    jogar_objeto: 15,
    sussurrar: 20,
    tocar_temperatura: 25,
    aparecer: 45,
    iniciar_cacada: 0,
    nada: 0,
  },

  // Temperatura (°C)
  tempBase: 18,
  tempGhostRoom: 13,
  tempCold: 2,
  tempRecoverSecs: 60,

  // Relâmpagos (cosméticos, sincronizados pelo host)
  lightningMinSecs: 35,
  lightningMaxSecs: 100,
};
