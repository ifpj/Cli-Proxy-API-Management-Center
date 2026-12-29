import styles from './SegmentedControl.module.scss';

interface SegmentedControlProps<T extends string> {
  ariaLabel: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  dangerValue?: T;
}

export function SegmentedControl<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
  dangerValue,
}: SegmentedControlProps<T>) {
  return (
    <div className={styles.segmented} role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = value === option.value;
        const className = [
          styles.segment,
          active && styles.segmentActive,
          option.value === dangerValue && styles.segmentDanger,
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={option.value}
            type="button"
            className={className}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
