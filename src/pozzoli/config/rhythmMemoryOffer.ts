/**
 * Configuração da oferta de Upgrade — Memória Rítmica (SyncPay)
 *
 * Para colocar no ar:
 * 1) Crie o produto/oferta "Memória Rítmica" na SyncPay.
 * 2) Defina VITE_SYNCPAY_MEMORIA_CHECKOUT_URL no .env (ou substitua o fallback abaixo).
 * 3) No Supabase (Edge Function syncpay-webhook), defina SYNCPAY_MEMORIA_OFFER_IDS
 *    com o ID/slug da oferta da SyncPay (ou adicione direto em OFERTA_MEMORIA_IDS).
 */
export const RHYTHM_MEMORY_OFFER = {
  title: 'Memória Rítmica',
  headline: 'Pare de decifrar nota por nota. Leia ritmos inteiros de imediato.',
  subtitle: 'Reconheça. Memorize. Domine.',
  badge: 'Upgrade Exclusivo • Acesso Vitalício',
  checkoutUrl:
    (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_SYNCPAY_MEMORIA_CHECKOUT_URL || 'https://link.syncpayments.com.br/VKqhCd',
  benefitsForStudent: [
    {
      title: 'Leitura à primeira vista muito mais rápida',
      desc: 'Treine seu cérebro para bater o olho e reconhecer células rítmicas completas como se fossem palavras.',
    },
    {
      title: 'Memorização visual e auditiva real',
      desc: 'Desenvolva memória de curto e longo prazo para manter o pulso firme mesmo em passagens difíceis.',
    },
    {
      title: 'Correção inteligente dos seus pontos fracos',
      desc: 'O sistema detecta os padrões que você mais erra e traz de volta na hora certa até você dominar.',
    },
  ],
  whatItIncludes: [
    {
      label: '300 Padrões Rítmicos',
      detail: '50 exercícios por módulo em partitura musical real (sem atalhos ou símbolos falsos).',
    },
    {
      label: '6 Módulos Progressivos',
      detail: 'Da semibreve e pausas até síncopes, contratempos, memorização relâmpago, tercinas e fusas.',
    },
    {
      label: '6 Formatos de Treino',
      detail: 'Identifique, Memorize (2s–8s), Encontre a Diferente, Complete, Ouça e Desafio Contra o Tempo.',
    },
    {
      label: 'Revisão Espaçada + Desempenho',
      detail: 'Ciclos automáticos (hoje, 1d, 3d, 7d, 14d, 30d), conquistas e estatísticas reais.',
    },
  ],
};

export function buildRhythmMemoryCheckoutUrl(userEmail?: string | null): string | null {
  const base = RHYTHM_MEMORY_OFFER.checkoutUrl.trim();
  if (!base) return null;
  if (!userEmail) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}email=${encodeURIComponent(userEmail)}`;
}
