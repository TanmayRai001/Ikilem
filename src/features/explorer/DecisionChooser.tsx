import { SKIP_EVENT, type LifeId, type PendingDilemma } from '../../simulation';
import styles from './explorer.module.css';

interface Props {
  pending: PendingDilemma;
  lives: LifeId[];
  onDecide: (life: LifeId, dilemmaId: string, optionId: string) => void;
}

/** The options of an open dilemma, with a choice row for each waiting life. */
export function DecisionChooser({ pending, lives, onDecide }: Props) {
  return (
    <div className={styles.chooser}>
      <ol className={styles.options}>
        {pending.options.map((o, i) => (
          <li key={o.id}>
            <span className={styles.optIndex}>{String.fromCharCode(97 + i)}.</span>
            <h4>{o.label}</h4>
            <p>{o.summary}</p>
            {o.possibilities.length > 0 && (
              <>
                <p className={styles.optPossLabel}>Could lead to, none guaranteed</p>
                <ul>
                  {o.possibilities.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
          </li>
        ))}
      </ol>
      <div className={styles.choiceRows}>
        {lives.map((life) => (
          <div key={life} className={styles.choiceRow} data-life={life}>
            <span className={styles.lifeTag} data-life={life}><i />Life {life}</span>
            <div>
              {pending.options.map((o) => (
                <button key={o.id} type="button" onClick={() => onDecide(life, pending.dilemmaId, o.id)}>
                  {o.label}
                </button>
              ))}
              <button type="button" className={styles.auto} onClick={() => onDecide(life, pending.dilemmaId, 'auto')} title="Their disposition and values weigh the options; the seed decides.">
                Let them decide
              </button>
              {!!pending.sensitive?.length && (
                <button type="button" className={styles.auto} onClick={() => onDecide(life, pending.dilemmaId, SKIP_EVENT)} title="Remove this situation from the life. No penalty: it simply does not happen.">
                  Skip this situation
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
