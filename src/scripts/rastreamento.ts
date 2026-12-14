import { conversaoSendTo, ga4Ativo } from '../config/site';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    __kgAnimacoes?: boolean;
  }
}

/** Conversão do Google Ads, evento GA4 e evento Contact da Meta de um clique que leva ao WhatsApp. */
export function rastrearWhatsapp(cta: string, local: string) {
  window.fbq?.('track', 'Contact', { content_name: cta, content_category: local });
  if (!window.gtag) return;
  const sendTo = conversaoSendTo();
  if (sendTo) {
    window.gtag('event', 'conversion', { send_to: sendTo, transport_type: 'beacon' });
  }
  if (ga4Ativo()) {
    window.gtag('event', 'whatsapp_click', { cta, local, transport_type: 'beacon' });
  }
}

/** Envio de formulário. `valor` (R$) vai junto quando o pedido já tem preço, como na ceia. */
export function rastrearLead(valor?: number) {
  const comValor = valor ? { value: valor, currency: 'BRL' } : {};
  window.fbq?.('track', 'Lead', comValor);
  if (window.gtag && ga4Ativo()) {
    window.gtag('event', 'generate_lead', { ...comValor, transport_type: 'beacon' });
  }
}

document.addEventListener('click', (evento) => {
  const link = (evento.target as Element).closest<HTMLAnchorElement>('a[href^="/whatsapp"], a[href*="wa.me"]');
  if (link) rastrearWhatsapp(link.dataset.cta ?? 'geral', link.dataset.local ?? 'desconhecido');
});
