/*
  Shared framer-motion variants — the app's motion vocabulary.

  Conventions:
  - Motion lives only in leaf client components; never in server components.
  - Always respect reduced motion: `const reduce = useReducedMotion()` and
    pass `variants={reduce ? undefined : fadeInUp}` (or equivalent).
  - AnimatePresence is reserved for panels, dialogs, and tab content.
  - Soft easing, small distances — motion should support usability, not
    perform for it.
*/
import type { Variants } from "framer-motion";

export const EASE_SOFT = [0.22, 1, 0.36, 1] as const;

export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: EASE_SOFT },
  },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.25, ease: "easeOut" } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.25, ease: EASE_SOFT },
  },
};

/* Apply to a parent with children using fadeInUp/fadeIn/scaleIn */
export const staggerChildren: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
};
