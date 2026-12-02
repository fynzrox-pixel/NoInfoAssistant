import { motion } from 'framer-motion';

export function Logo({ size = 36, compact = false }: { size?: number; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="NoInfoAssistant logo">
        <defs>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="62" height="62" rx="18" fill="#121222" stroke="rgba(139,92,246,0.45)" strokeWidth="1.5" />
        <path d="M20 46V18l24 28V18" fill="none" stroke="url(#logoGrad)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="44" cy="18" r="3" fill="#A78BFA" />
      </svg>
      {!compact && (
        <div className="leading-none">
          <div className="text-[15px] font-extrabold tracking-tight">
            NoInfo<span className="gradient-text">Assistant</span>
          </div>
          <div className="mt-1 text-[8px] font-semibold tracking-[0.22em] text-muted">BY NOINFOTEAM</div>
        </div>
      )}
    </div>
  );
}

/** Original animated AI core — layered rings + floating node network. */
export function AIOrb({ size = 150, active = false }: { size?: number; active?: boolean }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <motion.div
        className="absolute inset-0 rounded-full bg-gradient-to-br from-purple/25 via-purple/10 to-blue/20 blur-2xl"
        animate={{ scale: active ? [1, 1.15, 1] : [1, 1.08, 1], opacity: [0.6, 0.9, 0.6] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-[12%] rounded-full border border-purple/25" />
      <div className="absolute inset-[4%] rounded-full border border-white/[0.05]" />
      <motion.div
        className="absolute inset-[18%] rounded-full border border-accent/30 border-t-transparent"
        animate={{ rotate: 360 }} transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="absolute inset-[28%] rounded-full border border-blue/30 border-b-transparent"
        animate={{ rotate: -360 }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="absolute inset-[36%] rounded-full bg-gradient-to-br from-accent via-purple to-blue shadow-[0_0_45px_rgba(139,92,246,0.6)]"
        animate={{ scale: active ? [1, 1.12, 0.95, 1] : [1, 1.05, 1], borderRadius: ['48% 52% 55% 45%', '55% 45% 42% 58%', '48% 52% 55% 45%'] }}
        transition={{ duration: active ? 1.4 : 5, repeat: Infinity, ease: 'easeInOut' }}
      />
      <svg className="absolute inset-0" viewBox="0 0 100 100">
        {[[18, 30], [82, 26], [74, 78], [24, 72], [50, 10], [90, 55]].map(([x, y], i) => (
          <motion.circle key={i} cx={x} cy={y} r="1.6" fill={i % 2 ? '#3B82F6' : '#A78BFA'}
            animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: i * 0.25 }} />
        ))}
      </svg>
      <motion.div className="absolute inset-[-6%] rounded-full border border-purple/20"
        animate={{ scale: [0.95, 1.12], opacity: [0.5, 0] }} transition={{ duration: 2.8, repeat: Infinity }} />
    </div>
  );
}

export function Splash({ onDone }: { onDone: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg grid-bg"
      initial={{ opacity: 1 }} exit={{ opacity: 0 }} onAnimationComplete={onDone}>
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
        <AIOrb size={170} active />
      </motion.div>
      <motion.h1 className="mt-10 text-3xl font-extrabold tracking-tight"
        initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>
        NoInfo<span className="gradient-text">Assistant</span>
      </motion.h1>
      <motion.p className="mt-2 text-xs tracking-[0.32em] text-muted"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
        YOUR INTELLIGENCE. YOUR WORLD.
      </motion.p>
      <motion.div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-white/[0.06]"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
        <motion.div className="h-full rounded-full bg-gradient-to-r from-purple to-blue"
          initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 1.5, delay: 0.4, ease: 'easeInOut' }} />
      </motion.div>
    </motion.div>
  );
}
