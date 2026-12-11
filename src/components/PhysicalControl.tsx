import {
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { soundEngine } from '../utils/soundEngine';

export function triggerHaptic(ms = 8) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore if blocked by browser policy
    }
  }
}

export type PhysicalSoundMode = 'tap' | 'toggle-bright' | 'toggle-dark' | 'link' | 'none';

interface SharedPhysicalProps {
  children: ReactNode;
  className?: string;
  magneticStrength?: number;
  tiltStrength?: number;
  sheenColor?: string;
  rippleClassName?: string;
  hapticMs?: number;
  soundMode?: PhysicalSoundMode;
  hoverSound?: boolean;
}

type PhysicalButtonProps = SharedPhysicalProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'>;

type PhysicalLinkProps = SharedPhysicalProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'>;

function playSoundForMode(mode: PhysicalSoundMode) {
  switch (mode) {
    case 'tap':
      soundEngine.playTapDetent();
      break;
    case 'toggle-bright':
      soundEngine.playToggleSwitch(true);
      break;
    case 'toggle-dark':
      soundEngine.playToggleSwitch(false);
      break;
    case 'link':
      soundEngine.playLinkDepart();
      break;
    case 'none':
      break;
  }
}

function usePhysicalPointer(magneticStrength: number, tiltStrength: number) {
  const prefersReducedMotion = useReducedMotion();
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);

  const spring = { stiffness: 320, damping: 22, mass: 0.6 };
  const smoothX = useSpring(rawX, spring);
  const smoothY = useSpring(rawY, spring);

  const tx = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : v * magneticStrength));
  const ty = useTransform(smoothY, (v) => (prefersReducedMotion ? 0 : v * magneticStrength));
  const rotateY = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : v * tiltStrength));
  const rotateX = useTransform(smoothY, (v) => (prefersReducedMotion ? 0 : -v * tiltStrength));

  const onMove = <T extends HTMLElement>(e: ReactPointerEvent<T>, el: T | null) => {
    if (prefersReducedMotion || !el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    rawX.set(px * 2 - 1);
    rawY.set(py * 2 - 1);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
  };

  const onDown = <T extends HTMLElement>(
    e: ReactPointerEvent<T>,
    el: T | null,
    hapticMs: number,
    soundMode: PhysicalSoundMode,
  ) => {
    triggerHaptic(hapticMs);
    playSoundForMode(soundMode);
    onMove(e, el);
    if (!prefersReducedMotion && el) {
      const rect = el.getBoundingClientRect();
      setRipple({
        id: Date.now() + Math.random(),
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  const reset = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return {
    prefersReducedMotion,
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  };
}

export function PhysicalButton({
  children,
  className = '',
  magneticStrength = 3.5,
  tiltStrength = 7,
  sheenColor = 'rgba(255,255,255,0.18)',
  rippleClassName = 'bg-neutral-950/15 dark:bg-white/20',
  hapticMs = 7,
  soundMode = 'tap',
  hoverSound = true,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  type = 'button',
  ...rest
}: PhysicalButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const {
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  } = usePhysicalPointer(magneticStrength, tiltStrength);

  const sheenBg = useMotionTemplate`radial-gradient(120px circle at ${sheenX}% ${sheenY}%, ${sheenColor}, transparent 72%)`;

  return (
    <motion.button
      ref={ref}
      type={type}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      style={{
        x: tx,
        y: ty,
        rotateX,
        rotateY,
        transformPerspective: 600,
      }}
      onPointerEnter={(e) => {
        if (hoverSound && e.pointerType === 'mouse') {
          soundEngine.playHoverTick();
        }
        onPointerEnter?.(e);
      }}
      onPointerMove={(e) => {
        onMove(e, ref.current);
        onPointerMove?.(e);
      }}
      onPointerDown={(e) => {
        onDown(e, ref.current, hapticMs, soundMode);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') reset();
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        reset();
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        reset();
        onPointerCancel?.(e);
      }}
      onKeyDown={(e) => {
        if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
          triggerHaptic(hapticMs);
          playSoundForMode(soundMode);
        }
        onKeyDown?.(e);
      }}
      onClick={onClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      <motion.span
        aria-hidden="true"
        style={{ backgroundImage: sheenBg }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-active:opacity-100"
      />
      {ripple && (
        <motion.span
          key={ripple.id}
          aria-hidden="true"
          initial={{ scale: 0, opacity: 0.35 }}
          animate={{ scale: 2.8, opacity: 0 }}
          transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          onAnimationComplete={() => setRipple(null)}
          style={{ left: ripple.x, top: ripple.y }}
          className={`pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full ${rippleClassName}`}
        />
      )}
      {children}
    </motion.button>
  );
}

export function PhysicalLink({
  children,
  className = '',
  magneticStrength = 4,
  tiltStrength = 7,
  sheenColor = 'rgba(255,255,255,0.2)',
  rippleClassName = 'bg-neutral-950/15 dark:bg-white/20',
  hapticMs = 8,
  soundMode = 'link',
  hoverSound = true,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  ...rest
}: PhysicalLinkProps) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const {
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  } = usePhysicalPointer(magneticStrength, tiltStrength);

  const sheenBg = useMotionTemplate`radial-gradient(140px circle at ${sheenX}% ${sheenY}%, ${sheenColor}, transparent 72%)`;

  return (
    <motion.a
      ref={ref}
      whileHover={{ scale: 1.025 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 440, damping: 24 }}
      style={{
        x: tx,
        y: ty,
        rotateX,
        rotateY,
        transformPerspective: 700,
      }}
      onPointerEnter={(e) => {
        if (hoverSound && e.pointerType === 'mouse') {
          soundEngine.playHoverTick();
        }
        onPointerEnter?.(e);
      }}
      onPointerMove={(e) => {
        onMove(e, ref.current);
        onPointerMove?.(e);
      }}
      onPointerDown={(e) => {
        onDown(e, ref.current, hapticMs, soundMode);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') reset();
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        reset();
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        reset();
        onPointerCancel?.(e);
      }}
      onClick={onClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      <motion.span
        aria-hidden="true"
        style={{ backgroundImage: sheenBg }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-active:opacity-100"
      />
      {ripple && (
        <motion.span
          key={ripple.id}
          aria-hidden="true"
          initial={{ scale: 0, opacity: 0.35 }}
          animate={{ scale: 3, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          onAnimationComplete={() => setRipple(null)}
          style={{ left: ripple.x, top: ripple.y }}
          className={`pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${rippleClassName}`}
        />
      )}
      {children}
    </motion.a>
  );
}
