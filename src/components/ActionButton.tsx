'use client';

import { useActionState } from 'react';
import type { ActionResult } from '@/lib/result';

type Props = {
  action: (prev: ActionResult) => Promise<ActionResult>;
  label: string;
  pendingLabel?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'probe';
  testId?: string;
  ariaLabel?: string;
  compact?: boolean;
};

/** A one-click server action that shows what the server answered, right next to the button. */
export function ActionButton({ action, label, pendingLabel, variant = 'secondary', testId, ariaLabel, compact }: Props) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={compact ? 'inline-form compact' : 'inline-form'}>
      <button className={`btn ${variant}`} disabled={pending} data-testid={testId} aria-label={ariaLabel}>
        {pending ? (pendingLabel ?? 'Working…') : label}
      </button>
      {state && !compact && (
        <span role="status" className={state.ok ? 'result ok' : 'result bad'} data-testid={testId ? `${testId}-result` : undefined}>
          {state.ok ? state.message : state.error}
        </span>
      )}
      {state && compact && !state.ok && (
        <span role="alert" className="result bad tiny">{state.error}</span>
      )}
    </form>
  );
}
