import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, Play, Target } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import './HomePage.css';

/**
 * LookersHub home: the brand's marketing page (story → proof → collaboration).
 * Source: LookersHub_Brand_Homepage_Framework_AR.md. Vision and mission are always shown in full.
 * Video and project media are slots: the final videos/loops are produced later and drop in by path.
 */
const copy = {
  ar: {
    hero1: 'نفس العالم.', hero2: 'رؤية مختلفة.', heroSub: 'نجمع الرؤى المختلفة، ونحوّل الأفكار إلى واقع.',
    story: 'حكاية الـ Lookers', soon: 'الفيديو قريبًا',
    vmTitle: 'رؤيتنا تقود ما نبنيه', vision: 'رؤيتنا', mission: 'رسالتنا',
    visionText: 'أن نبني عالمًا تجد فيه الرؤى المختلفة فرصتها لتتحول إلى أفكار ومنتجات تصنع أثرًا حقيقيًا.',
    missionText: 'نجمع أصحاب الرؤى المختلفة، نفهم احتياجات السوق ومشكلاته، ونحوّل أفكارنا وأفكار شركائنا إلى منتجات وحلول قابلة للاستخدام والتطوير.',
    galleryTitle: 'من الرؤية إلى الواقع.', gallerySub: 'بدأنا بأفكارنا. وبنينا لها مكانًا في الواقع.',
    path: ['نلاحظ', 'نفهم', 'نبني', 'نطوّر'], tryAI: 'جرّب Lookers AI',
    collabTitle: 'رؤيتنا تمتد لفكرتك.', collabText: 'بنفس التفكير اللي بنبني بيه أفكارنا، نشتغل معاك على فكرتك.',
    start: 'ابدأ مشروعك', talk: 'خلّينا نتكلم',
  },
  en: {
    hero1: 'Same world.', hero2: 'A different vision.', heroSub: 'We bring different visions together and turn ideas into reality.',
    story: 'The Lookers story', soon: 'Video coming soon',
    vmTitle: 'Our vision drives what we build', vision: 'Our vision', mission: 'Our mission',
    visionText: 'To build a world where different visions get their chance to become ideas and products that make a real impact.',
    missionText: 'We bring together people with different visions, understand the market’s needs and problems, and turn our ideas and our partners’ ideas into products and solutions that are usable and keep improving.',
    galleryTitle: 'From vision to reality.', gallerySub: 'We started with our own ideas. And built them a place in reality.',
    path: ['Observe', 'Understand', 'Build', 'Evolve'], tryAI: 'Try Lookers AI',
    collabTitle: 'Our vision extends to your idea.', collabText: 'With the same thinking we build our own ideas with, we work with you on yours.',
    start: 'Start your project', talk: 'Let’s talk',
  },
};

/** Project slots: cover now, a light looping animation later (no play icon on these). */
const projects = [
  { name: 'Kosmos', cover: '/assets/home/kosmos.webp' },
  { name: 'Pick', cover: '/assets/home/pick.webp' },
  { name: 'Aero Runner', cover: '/assets/home/aero.webp' },
  { name: 'HERA SYSTEM ERP', cover: '/assets/home/hera.webp' },
];

/** A video slot: poster + play mark. Until the video exists it says so instead of pretending to play. */
function VideoSlot({ poster, label, soon, wide }: { poster: string; label: string; soon: string; wide?: boolean }) {
  return (
    <figure className={`home-media home-media--video${wide ? ' home-media--wide' : ''}`} aria-label={`${label} · ${soon}`}>
      <img src={poster} alt="" loading="lazy" decoding="async" />
      <span className="home-media__play" aria-hidden="true"><Play size={26} fill="currentColor" /></span>
      <figcaption><strong>{label}</strong><span className="home-media__soon">{soon}</span></figcaption>
    </figure>
  );
}

const HomePage: React.FC = () => {
  const { lang } = useLanguage();
  const t = copy[lang];
  const Forward = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="home" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Story, vision and mission */}
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-wrap home-hero__copy">
          <h1 id="home-hero-title"><span>{t.hero1}</span><span className="is-gold">{t.hero2}</span></h1>
          <p>{t.heroSub}</p>
        </div>
      </section>

      <section className="home-wrap home-story" aria-label={t.story}>
        <VideoSlot poster="/assets/home/story.webp" label={t.story} soon={t.soon} wide />
      </section>

      <section className="home-wrap home-vm" aria-labelledby="home-vm-title">
        <h2 id="home-vm-title" className="home-vm__title"><span>{t.vmTitle}</span></h2>
        <div className="home-vm__panel">
          <article>
            <h3><Eye size={22} aria-hidden="true" /> {t.vision}</h3>
            <p>{t.visionText}</p>
          </article>
          <article>
            <h3><Target size={22} aria-hidden="true" /> {t.mission}</h3>
            <p>{t.missionText}</p>
          </article>
        </div>
      </section>

      {/* Work gallery */}
      <section className="home-gallery" aria-labelledby="home-gallery-title">
        <div className="home-wrap">
          <header className="home-gallery__head">
            <h2 id="home-gallery-title">{t.galleryTitle}</h2>
            <p>{t.gallerySub}</p>
            <ol className="home-path">{t.path.map(step => <li key={step}>{step}</li>)}</ol>
          </header>
          <Link to="/lookers-ai" className="home-gallery__ai" aria-label={t.tryAI}>
            <VideoSlot poster="/assets/home/ai.webp" label="Lookers AI" soon={t.soon} wide />
            <span className="home-gallery__cta">{t.tryAI} <Forward size={16} aria-hidden="true" /></span>
          </Link>
          <ul className="home-projects">
            {projects.map(p => (
              <li key={p.name}>
                <Link to="/projects" className="home-media home-media--project">
                  <img src={p.cover} alt="" loading="lazy" decoding="async" />
                  <span className="home-media__name" dir="ltr">{p.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Collaboration */}
      <section className="home-collab" aria-labelledby="home-collab-title">
        <div className="home-wrap home-collab__copy">
          <h2 id="home-collab-title">{t.collabTitle}</h2>
          <p>{t.collabText}</p>
          <div className="home-collab__actions">
            <Link to="/start-your-project" className="home-btn home-btn--primary">{t.start} <Forward size={18} aria-hidden="true" /></Link>
            <Link to="/contact" className="home-btn home-btn--ghost">{t.talk}</Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
