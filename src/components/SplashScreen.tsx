import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SplashScreenProps {
  visible: boolean;
  onDone: () => void;
}

export function SplashScreen({ visible, onDone }: SplashScreenProps) {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onDone, 950);
    return () => window.clearTimeout(timer);
  }, [visible, onDone]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="ejk-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] } }}
          onClick={onDone}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#000B21] text-[#F4F6FA] cursor-pointer overflow-hidden select-none"
          aria-label="EJ-KOSEN × BEKOSEN Loading"
        >
          {/* Subtle architectural circuit / Kumiko grid */}
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #9AB8FF 1px, transparent 1px), linear-gradient(to bottom, #9AB8FF 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />

          {/* Crimson Japanese sun radial bloom matching BEKOSEN */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-80 h-80 rounded-full bg-[#C4102E]/26 blur-[78px]"
          />

          <div className="relative flex flex-col items-center gap-5 px-6">
            <motion.div
              initial={{ scale: 0.86, y: 14, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex items-center gap-4 sm:gap-5"
            >
              <img
                src="./brand/ej-kosen-logo-dark-sm.png"
                alt="EJ-KOSEN"
                className="h-16 sm:h-20 w-auto object-contain drop-shadow-[0_10px_28px_rgba(196,16,46,0.28)]"
              />
              <span className="h-12 w-px bg-white/20" />
              <img
                src="./brand/bekosen-badge.png"
                alt="BEKOSEN"
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-contain shadow-[0_10px_32px_rgba(196,16,46,0.35)]"
              />
            </motion.div>

            {/* Hairline crimson precision sweep */}
            <div className="w-48 h-[2px] rounded-full bg-white/12 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full bg-gradient-to-r from-[#C4102E] via-[#FF385C] to-[#C4102E]"
              />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 0.85, y: 0 }}
              transition={{ delay: 0.2, duration: 0.4 }}
              className="text-center space-y-1"
            >
              <p className="text-[11px] font-mono tracking-[0.26em] uppercase text-[#F4F6FA]">
                Academic Portal
              </p>
              <p className="text-[11px] text-[#A5B2CC]">
                Built by <span className="font-semibold text-white">Mahmoud Hatem</span> ·{' '}
                <span className="font-bold text-[#FF4D6A]">BEKOSEN</span>
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
