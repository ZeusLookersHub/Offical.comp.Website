import React from 'react';
import { Mail } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import signature from '../assets/lookershub-signature.webp';
import './Footer.css';

/** Contact details from the brand framework. Social icons join when the real account links are provided. */
export const CONTACT = { email: 'Info@lookershub.com', phone: '+20 111 851 3761', whatsapp: '201118513761' };

export function WhatsAppIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

const Footer: React.FC = () => {
  const { lang } = useLanguage();
  return (
    <footer className="site-footer" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="site-footer__row">
        <img className="site-footer__logo" src={signature} alt="LookersHub" width="182" height="64" />
        <a className="site-footer__item" href={`mailto:${CONTACT.email}`}><Mail size={20} aria-hidden="true" /> <span dir="ltr">{CONTACT.email}</span></a>
        <a className="site-footer__item" href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> <span dir="ltr">{CONTACT.phone}</span></a>
      </div>
      <p className="site-footer__copy">
        <span dir="ltr">© {new Date().getFullYear()} LookersHub</span>{' '}
        {lang === 'en' ? 'All rights reserved.' : 'جميع الحقوق محفوظة.'}
      </p>
    </footer>
  );
};

/** Fixed WhatsApp button on every page, kept clear of the Lookers AI composer. */
export const WhatsAppFloat: React.FC = () => {
  const { lang } = useLanguage();
  return (
    <a className="whatsapp-float" href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noopener noreferrer"
      aria-label={lang === 'ar' ? 'كلّمنا على واتساب' : 'Chat with us on WhatsApp'}>
      <WhatsAppIcon size={28} />
    </a>
  );
};

export default Footer;
