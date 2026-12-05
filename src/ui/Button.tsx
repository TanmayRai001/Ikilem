import type { ReactNode } from 'react';
import styles from './ui.module.css';

interface Props {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  arrow?: boolean;
  className?: string;
  disabled?: boolean;
}

export function Button({ children, href, onClick, primary, arrow, className = '', disabled }: Props) {
  const cls = `${styles.button} ${primary ? styles.primary : ''} ${className}`;
  const inner = (
    <>
      <span>{children}</span>
      {arrow && <span className={styles.arrow} aria-hidden="true">→</span>}
    </>
  );
  return href ? (
    <a className={cls} href={href}>{inner}</a>
  ) : (
    <button type="button" className={cls} onClick={onClick} disabled={disabled}>{inner}</button>
  );
}
