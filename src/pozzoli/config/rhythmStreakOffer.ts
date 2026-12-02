/**
 * Configuração da oferta de Upgrade — Desafio Streak (Ouça e Toque)
 */
export const RHYTHM_STREAK_OFFER = {
  title: 'Desafio Streak',
  badge: 'UPGRADE EXCLUSIVO',
  gameHighlight: '🎮 Um jogo intuitivo, dinâmico e super interessante para estudantes de música!',
  headline: 'Você entende a partitura... mas ainda trava na hora de tocar no tempo?',
  subheadline:
    'Treine seu cérebro e suas mãos para reagir no pulso exato — ouvindo, batendo no ritmo e vendo sua precisão em milissegundos.',
  challengeHook: 'Quantos compassos seguidos você consegue acertar sem perder o pulso?',
  checkoutUrl:
    (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_SYNCPAY_STREAK_CHECKOUT_URL || 'https://link.syncpayments.com.br/1fchwW',
  beforeAfter: {
    before: [
      'Lê o ritmo devagar e se perde quando o andamento acelera',
      'Fica na dúvida se está adiantando ou atrasando a batida',
      'Trava na hora de tocar junto com metrônomo ou outros músicos',
    ],
    after: [
      'Ouve o padrão e responde no tempo exato sem pensar duas vezes',
      'Corrige desvios de milissegundos com feedback visual imediato',
      'Constrói um pulso firme, automático e confiante para qualquer música',
    ],
  },
  whatItIncludes: [
    {
      label: '120 Desafios Progressivos',
      detail: '3 níveis: Fácil (semínimas/colcheias), Médio (contratempos) e Avançado (semicolcheias/síncopes).',
    },
    {
      label: 'Precisão em Milissegundos',
      detail: 'Avaliação real de cada batida com borda verde/vermelha e revelação da partitura VexFlow.',
    },
    {
      label: 'Andamento de 60 a 140 BPM',
      detail: 'Ciclo contínuo sem parar o metrônomo, com grade visual (1 + 2 + 3 + 4 +) ou partitura.',
    },
    {
      label: 'Ranking dos Alunos (Top 10)',
      detail: 'Bata seu recorde de compassos seguidos e dispute o topo da tabela.',
    },
  ],
};

export function buildRhythmStreakCheckoutUrl(userEmail?: string | null): string | null {
  const base = RHYTHM_STREAK_OFFER.checkoutUrl.trim();
  if (!base) return null;
  if (!userEmail) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}email=${encodeURIComponent(userEmail)}`;
}
