import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLenis } from 'lenis/react';
import { House, Layers3, Gamepad2, Users, Mail, Moon, CloudLightning, ArrowUpRight } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { PROJECT_LINKS } from '../lib/projects';
import LanguageSwitch from './LanguageSwitch';

const NAV_ITEMS = ['home', 'metropol', 'koncolos', 'games', 'engine', 'about', 'contact'];
const ICONS = { home: House, metropol: CloudLightning, koncolos: Moon, games: Layers3, engine: Gamepad2, about: Users, contact: Mail };
// Kendi sayfası olan oyunlar. `short` kenar çubuğuna sığan addır; tam adı ekran okuyucu okur.
const PAGES = {
  metropol: { name: 'METROPOL: OMEGA', short: 'METROPOL', href: PROJECT_LINKS.metropol.promo },
  koncolos: { name: 'Koncolos', short: 'Koncolos', href: '/koncolos/' },
};
const destination = item => PAGES[item]?.href || '#' + item;

export default function Navbar() {
  const { t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const lenis = useLenis();

  // Mobil menü açıkken arkadaki sayfa kaymasın (Lenis + native, ikisi de).
  useEffect(() => {
    if (!isOpen) return undefined;
    const close = () => setIsOpen(false);
    const keys = (e) => {
      if (e.key === 'Escape') { close(); document.getElementById('menu-toggle')?.focus(); }
    };
    const desktop = window.matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', close);
    window.addEventListener('keydown', keys);
    const main = document.getElementById('main');
    main.inert = true;
    lenis?.stop();
    document.body.style.overflow = 'hidden';
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('keydown', keys);
      main.inert = false;
      lenis?.start();
      document.body.style.overflow = '';
    };
  }, [isOpen, lenis]);

  useEffect(() => {
    const handleScroll = () => {
      const sections = NAV_ITEMS.filter(item => !PAGES[item]);
      for (const section of [...sections].reverse()) {
        const el = document.getElementById(section);
        if (el && el.getBoundingClientRect().top <= 190) {
          setActiveSection(section);
          return;
        }
      }
      setActiveSection('home');
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <motion.nav
        initial={{ x: -200, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        aria-label={t.nav.menu}
        className="hidden lg:flex fixed top-0 left-0 studio-rail h-screen w-56 bg-[#05070F]/80 backdrop-blur-2xl border-r border-white/5 flex-col justify-between items-center py-9 px-5 z-50"
      >
        {/* Sıvı cam kenar: sağ kenarda ışığın vurduğu ince bir şerit +
            logonun arkasından sızan indigo. Sidebar zaten blur'lu, sabit
            ve küçük bir yüzey — sitede backdrop-filter'ın kaldığı iki
            yerden biri (diğeri mobil header). */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-indigo-400/0 via-indigo-300/40 to-indigo-400/0"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72"
          style={{ background: 'radial-gradient(70% 60% at 50% 0%, rgba(99,102,241,0.16), transparent 75%)' }}
        />
        <div className="relative w-full flex flex-col items-center gap-4">
          <motion.a
            href="#home"
            whileHover={{ scale: 1.05 }}
            data-cursor="ring"
            className="w-24 h-24 flex items-center justify-center"
          >
            <img
              src="/ardeko.png"
              alt="Ardeko Studios"
              width={512} height={512} className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(99,102,241,0.3)]"
            />
          </motion.a>
          {/* Vaktiyle <h1>'di. Sayfada iki <h1> oluyordu (diğeri Hero'nun
              asıl başlığı) ve arama motorları/ekran okuyucular için sayfanın
              başlığı nav logosuyla yarışıyordu. Logotip bir başlık değil. */}
          <div className="text-center mt-1">
            <p className="text-sm font-black tracking-label-wide text-white">ARDEKO</p>
            <p className="text-[9px] font-medium tracking-label-x uppercase text-slate-400 mt-1">STUDIOS</p>
          </div>

          <LanguageSwitch className="mt-2" />
        </div>

        {/* Aktif bölüm göstergesi TEK bir cam hap ve öğeler arasında yay
            fiziğiyle KAYIYOR (layoutId). Eskiden her öğe kendi arka planını
            ayrı ayrı açıp kapatıyordu — gözün takip edeceği bir "şey"
            yoktu. Aynı hareket dili: Journey süzgeç çipleri, Viewport
            sekmeleri. */}
        <div className="relative flex flex-col gap-2 w-full">
          {NAV_ITEMS.map((item) => {
            const Icon = ICONS[item];
            const isActive = activeSection === item;
            return (
              <motion.a
                key={item}
                href={destination(item)}
                whileTap={{ scale: 0.97 }}
                data-cursor="ring"
                aria-label={PAGES[item]?.name}
                aria-current={isActive ? 'location' : undefined}
                className="relative group flex items-center gap-3 px-4 py-3 rounded-control"
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    className="lg absolute inset-0 rounded-control"
                  >
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.9)]" />
                  </motion.span>
                )}

                <Icon size={17} aria-hidden="true" className={isActive ? "relative text-indigo-300" : "text-slate-400 group-hover:text-indigo-300"} />
                <span
                  className={`relative z-10 text-[10px] uppercase font-extrabold tracking-[.14em] transition-colors duration-300 ${
                    isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'
                  }`}
                >
                  {PAGES[item]?.short || t.nav[item]}
                </span>

                {PAGES[item] ? <ArrowUpRight className="ml-auto text-indigo-300" size={15} /> : <span
                  className={`relative z-10 ml-auto h-1 w-1 rounded-full bg-indigo-400 transition-opacity duration-300 ${
                    isActive ? 'opacity-100 shadow-[0_0_8px_rgba(129,140,248,0.9)]' : 'opacity-0'
                  }`}
                />}
              </motion.a>
            );
          })}
        </div>

        {/* FOUNDER & SOCIALS */}
        <div className="relative w-full flex flex-col items-center gap-4">
          
          {/* Kişisel Web Sitesi Linki (Modern & Minimal Yerleşim) */}
          <motion.a
            href="https://ardaguner.com/"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            data-cursor="ring"
            className="group flex flex-col items-center gap-0.5 cursor-pointer select-none"
          >
            <span className="text-[9px] font-bold tracking-label-x uppercase text-slate-400 group-hover:text-indigo-400 transition-colors duration-300">
              {t.nav.founder}
            </span>
            <span className="text-[10px] font-black tracking-label text-gray-400 group-hover:text-white transition-colors duration-300">
              ARDA GÜNER
            </span>
          </motion.a>

          {/* İnce Şık Bir Ayırıcı Çizgi */}
          <div className="w-6 h-[1px] bg-white/10" />

          <div className="flex">
            <motion.a
              href="https://www.instagram.com/ardekostudios/"
              target="_blank"
              rel="noreferrer"
              whileHover={{ scale: 1.1, color: '#818cf8' }}
              data-cursor="ring"
              className="text-[10px] font-black tracking-label text-gray-400 hover:text-indigo-400 transition-colors uppercase"
            >
              INSTAGRAM
            </motion.a>
          </div>
          <a href="mailto:info@ardekostudios.com" className="text-[11px] font-medium text-gray-400 hover:text-white">info@ardekostudios.com</a>
        </div>
      </motion.nav>

      {/* MOBILE HEADER */}
      <div className="lg:hidden fixed top-0 left-0 w-full h-16 bg-[#05070F]/75 backdrop-blur-xl flex justify-between items-center px-5 z-50 shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
        {/* Alt kenarda ışık şeridi — sidebar'ın sağ kenarındakinin yatay hâli. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-indigo-400/0 via-indigo-300/35 to-indigo-400/0"
        />
        <a href="#home">
          <img
            src="/ardeko.png"
            alt="Ardeko Studios"
            width={512}
            height={512}
            className="h-11 w-auto object-contain"
          />
        </a>
        <div className="flex items-center gap-3">
          <LanguageSwitch />
          <button
            onClick={() => setIsOpen(!isOpen)}
            id="menu-toggle" aria-label={t.nav.toggle} aria-controls={isOpen ? "mobile-links" : undefined}
            aria-expanded={isOpen}
            className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 -mr-2"
          >
            <motion.div animate={isOpen ? { rotate: 45, y: 8 } : { rotate: 0, y: 0 }} className="w-5 h-0.5 bg-white origin-center" />
            <motion.div animate={isOpen ? { opacity: 0, x: -10 } : { opacity: 1, x: 0 }} className="w-5 h-0.5 bg-white" />
            <motion.div animate={isOpen ? { rotate: -45, y: -8 } : { rotate: 0, y: 0 }} className="w-5 h-0.5 bg-white origin-center" />
          </button>
        </div>
      </div>

      {/* MOBILE MENU */}
      <AnimatePresence>
        {isOpen && (
          <motion.nav
            initial={{ opacity: 0, clipPath: 'circle(0% at 95% 5%)' }}
            animate={{ opacity: 1, clipPath: 'circle(150% at 95% 5%)' }}
            exit={{ opacity: 0, clipPath: 'circle(0% at 95% 5%)' }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            aria-label={t.nav.menu} id="mobile-links"
            className="fixed inset-0 bg-[#05070F] z-40 flex flex-col justify-center items-center gap-5 overflow-y-auto pt-16 lg:hidden"
          >
            <img
              src="/ardeko.png"
              alt=""
              width={512}
              height={512}
              className="h-14 w-auto opacity-80"
            />
            
            {NAV_ITEMS.map((item, i) => (
              <motion.a
                key={item}
                href={destination(item)}
                onClick={() => setIsOpen(false)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07 }}
                className="-my-2 py-2 text-xl uppercase font-black tracking-label text-gray-400 hover:text-white transition-colors"
              >
                {PAGES[item]?.name || t.nav[item]}
              </motion.a>
            ))}

            {/* Mobile Founder Link (Menünün en altında zarifçe belirir) */}
            <motion.a
              href="https://ardaguner.com/"
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + NAV_ITEMS.length * 0.07 }}
              className="flex flex-col items-center gap-0.5 mt-8 group"
              onClick={() => setIsOpen(false)}
            >
              <span className="text-[9px] font-bold tracking-label-x text-gray-400">{t.nav.founder}</span>
              <span className="text-sm font-black tracking-label text-gray-400 group-hover:text-indigo-400 transition-colors duration-300">
                ARDA GÜNER
              </span>
            </motion.a>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}