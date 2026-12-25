/**
 * Genç Sosyal Motion Primitives
 * Powered by Motion for React.
 * Strictly GPU-composited (transform & opacity only) 60-120 FPS fluid animations
 * with native prefers-reduced-motion support.
 */
import { type Variants, type Transition } from 'motion/react';

// ==========================================
// EASINGS & SPRINGS (Fluid 60-120 FPS curves)
// ==========================================
export const easeFluid = [0.22, 1, 0.36, 1] as const;
export const easeExit = [0.4, 0, 1, 1] as const;

export const springSnappy: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.72,
};

export const springGentle: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.85,
};

// ==========================================
// TRANSITIONS
// ==========================================
export const microTransition: Transition = { duration: 0.16, ease: easeFluid };
export const standardTransition: Transition = { duration: 0.22, ease: easeFluid };
export const standardExitTransition: Transition = { duration: 0.14, ease: easeExit };
export const pageTransition: Transition = { duration: 0.22, ease: easeFluid };

// ==========================================
// VARIANTS
// ==========================================
export const fadeInVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: standardTransition },
  exit: { opacity: 0, transition: standardExitTransition },
};

export const pageInVariants: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.996 },
  visible: { opacity: 1, y: 0, scale: 1, transition: pageTransition },
  exit: { opacity: 0, transition: standardExitTransition },
};

export const cardVariants: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.99 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.26, ease: easeFluid },
  },
  exit: {
    opacity: 0,
    scale: 0.985,
    transition: standardExitTransition,
  },
};

export const modalVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.965 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: springSnappy,
  },
  exit: {
    opacity: 0,
    y: 10,
    scale: 0.97,
    transition: { duration: 0.14, ease: easeExit },
  },
};

export const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } },
};

export const popoverVariants: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: -6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: springSnappy,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -4,
    transition: { duration: 0.12, ease: easeExit },
  },
};

export const sheetVariants: Variants = {
  hidden: { y: 36, opacity: 0, scale: 0.985 },
  visible: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: springGentle,
  },
  exit: {
    y: 28,
    opacity: 0,
    scale: 0.99,
    transition: { duration: 0.15, ease: easeExit },
  },
};

export const toastVariants: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: springSnappy,
  },
  exit: {
    opacity: 0,
    y: 8,
    scale: 0.95,
    transition: standardExitTransition,
  },
};

export const scaleInVariants: Variants = {
  hidden: { opacity: 0, scale: 0.94 },
  visible: { opacity: 1, scale: 1, transition: springSnappy },
  exit: { opacity: 0, scale: 0.94, transition: { duration: 0.11, ease: easeExit } },
};

export const interactiveTap = {
  scale: 0.97,
};

export const interactiveHover = {
  scale: 1.01,
  y: -1.5,
};
