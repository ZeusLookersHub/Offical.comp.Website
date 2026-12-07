import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { LanguageProvider, useLanguage } from './LanguageContext';
import Header from './components/Header';
import Footer, { WhatsAppFloat } from './components/Footer';
import HomePage from './pages/HomePage';
import ServicesPage from './pages/ServicesPage';
import ProjectsPage from './pages/ProjectsPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import StartProjectPage from './pages/StartProjectPage';
import LookersAIPage from './pages/LookersAIPage';
import Loader from './components/Loader';

const AppContent: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { lang } = useLanguage();
  const isLookersAI = useLocation().pathname === '/lookers-ai';

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    
    // Simulate a brief premium loading experience
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1800);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(timer);
    };
  }, []);

  return (
    <>
      {isLoading && <Loader />}
      <div className={`${isLookersAI ? 'lookers-ai-shell' : ''} min-h-screen flex flex-col selection:bg-gold selection:text-black bg-navy ${lang === 'ar' ? 'font-arabic' : ''} ${isLoading ? 'opacity-0' : 'opacity-100 transition-opacity duration-1000'}`}>
        <Header scrolled={scrolled} />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/start-your-project" element={<StartProjectPage />} />
            <Route path="/lookers-ai" element={<LookersAIPage />} />
          </Routes>
        </main>
        {!isLookersAI && <Footer />}
        {!isLoading && <WhatsAppFloat />}
      </div>
    </>
  );
};

const App: React.FC = () => {
  return (
    <LanguageProvider>
      <Router>
        <AppContent />
      </Router>
    </LanguageProvider>
  );
};

export default App;