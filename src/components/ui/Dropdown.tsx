import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  createContext,
  useContext,
} from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { popoverVariants } from '../../lib/motion';

interface DropdownContextType {
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  close: () => void;
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
}

const DropdownContext = createContext<DropdownContextType | null>(null);

export function useDropdown() {
  const context = useContext(DropdownContext);
  if (!context) {
    throw new Error('useDropdown must be used within a Dropdown');
  }
  return context;
}

export interface DropdownProps {
  children: React.ReactNode;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Dropdown({
  children,
  isOpen: controlledOpen,
  onOpenChange,
  className,
}: DropdownProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const setIsOpen = useCallback(
    (val: boolean | ((prev: boolean) => boolean)) => {
      const nextVal = typeof val === 'function' ? val(isOpen) : val;
      if (!isControlled) {
        setUncontrolledOpen(nextVal);
      }
      onOpenChange?.(nextVal);
    },
    [isControlled, isOpen, onOpenChange]
  );

  const close = useCallback(() => setIsOpen(false), [setIsOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (dropdownRef.current?.contains(target)) return;
      if (contentRef.current?.contains(target)) return;
      close();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);

  return (
    <DropdownContext.Provider value={{ isOpen, setIsOpen, close, dropdownRef, contentRef }}>
      <div ref={dropdownRef} className={cn('relative inline-block text-left', className)}>
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export interface DropdownTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
  className?: string;
}

export function DropdownTrigger({ children, className }: DropdownTriggerProps) {
  const { isOpen, setIsOpen } = useDropdown();

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        setIsOpen((prev) => !prev);
      }}
      aria-expanded={isOpen}
      aria-haspopup="true"
      className={cn('inline-flex cursor-pointer select-none', className)}
    >
      {children}
    </div>
  );
}

export interface DropdownContentProps {
  children: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  width?: string;
}

export function DropdownContent({
  children,
  align = 'right',
  className,
  width = 'w-56',
}: DropdownContentProps) {
  const { isOpen, dropdownRef, contentRef } = useDropdown();
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });

  const updatePosition = useCallback(() => {
    const triggerEl = dropdownRef.current;
    if (!triggerEl || typeof window === 'undefined') return;

    const rect = triggerEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 8;

    const menuEl = contentRef.current;
    const menuHeight = menuEl?.offsetHeight || 240;
    const menuWidth = menuEl?.offsetWidth || 224;

    // Reserve ~80px at bottom on mobile for floating bottom nav so menus never hide behind it
    const bottomReserved = vw < 768 ? 84 : 16;
    const availableBelow = vh - rect.bottom - bottomReserved;
    const availableAbove = rect.top - 64;
    const openUpward = availableBelow < menuHeight && availableAbove > availableBelow;

    const nextCoords: {
      top?: number;
      bottom?: number;
      left?: number;
      right?: number;
      openUpward: boolean;
    } = { openUpward };

    if (openUpward) {
      nextCoords.bottom = Math.max(margin, vh - rect.top + gap);
    } else {
      nextCoords.top = Math.max(margin, rect.bottom + gap);
    }

    if (align === 'right') {
      const rightOffset = Math.max(margin, vw - rect.right);
      // Ensure left edge doesn't go off-screen on narrow phones
      if (vw - rightOffset - menuWidth < margin) {
        nextCoords.right = Math.max(margin, vw - menuWidth - margin);
      } else {
        nextCoords.right = rightOffset;
      }
    } else if (align === 'center') {
      const centeredLeft = rect.left + rect.width / 2 - menuWidth / 2;
      nextCoords.left = Math.min(Math.max(margin, centeredLeft), Math.max(margin, vw - menuWidth - margin));
    } else {
      nextCoords.left = Math.min(Math.max(margin, rect.left), Math.max(margin, vw - menuWidth - margin));
    }

    setCoords(nextCoords);
  }, [align, dropdownRef, contentRef]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  if (typeof document === 'undefined') return null;

  const originClass = coords.openUpward
    ? align === 'right'
      ? 'origin-bottom-right'
      : align === 'center'
      ? 'origin-bottom'
      : 'origin-bottom-left'
    : align === 'right'
    ? 'origin-top-right'
    : align === 'center'
    ? 'origin-top'
    : 'origin-top-left';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={contentRef}
          variants={popoverVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: coords.top !== undefined ? `${coords.top}px` : undefined,
            bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
            left: coords.left !== undefined ? `${coords.left}px` : undefined,
            right: coords.right !== undefined ? `${coords.right}px` : undefined,
          }}
          className={cn(
            'z-[100020] liquid-glass-strong will-change-transform rounded-[22px] p-1.5 overflow-hidden shadow-2xl border border-[var(--lg-border)] max-h-[min(75vh,420px)] overflow-y-auto',
            width,
            originClass,
            className
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export interface DropdownItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  isDanger?: boolean;
  className?: string;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
}

export function DropdownItem({
  children,
  icon,
  isDanger = false,
  className,
  onClick,
  disabled,
  ...props
}: DropdownItemProps) {
  const { close } = useDropdown();

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (disabled) return;
    onClick?.(e);
    close();
  };

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-left transition-colors duration-150 cursor-pointer',
        isDanger
          ? 'text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)]/60'
          : 'text-[var(--md-sys-color-on-surface)] hover:bg-white/45 dark:hover:bg-white/[0.08]',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        className
      )}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0 items-center text-current">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
    </button>
  );
}

export function DropdownHeader({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'px-4 py-2 text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider',
        className
      )}
    >
      {children}
    </div>
  );
}

export function DropdownDivider({ className }: { className?: string }) {
  return (
    <div
      className={cn('h-px my-1.5 bg-[var(--md-sys-color-outline-variant)]/60', className)}
      role="separator"
    />
  );
}
