import styles from './ui.module.css';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  title?: string;
}

export function Toggle({ checked, onChange, label, title }: Props) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={styles.toggle} onClick={() => onChange(!checked)} title={title}>
      <span className={styles.track}>
        <span className={styles.knob} />
      </span>
      {label}
    </button>
  );
}
