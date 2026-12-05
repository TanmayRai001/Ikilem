import { useEffect, useRef, type ElementType, type ReactNode } from 'react';

interface Props {
  as?: ElementType;
  className?: string;
  children: ReactNode;
  /** 'text' fades and rises; 'image' wipes in with a clip-path. */
  kind?: 'text' | 'image';
  delay?: number;
}

/** Reveals its content once when it scrolls into view (CSS-driven, see global.css). */
export function Reveal({ as: Tag = 'div', className, children, kind = 'text', delay = 0 }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const attr = kind === 'image' ? 'data-reveal-img' : 'data-reveal';
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.setAttribute(attr, 'in');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [kind]);
  const attrs = kind === 'image' ? { 'data-reveal-img': '' } : { 'data-reveal': '' };
  return (
    <Tag ref={ref} className={className} style={delay ? { transitionDelay: `${delay}ms` } : undefined} {...attrs}>
      {children}
    </Tag>
  );
}
