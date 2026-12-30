'use client';

import { useActionState } from 'react';
import type { ActionResult } from '@/lib/result';

type Props = {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  initial?: { title: string; body: string };
  testId: string;
};

export function DocumentForm({ action, submitLabel, initial, testId }: Props) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="doc-form" data-testid={testId}>
      <label>
        <span>Title</span>
        <input name="title" defaultValue={initial?.title} maxLength={120} required />
      </label>
      <label>
        <span>Body</span>
        <textarea name="body" defaultValue={initial?.body} rows={5} maxLength={4000} required />
      </label>
      <div className="row">
        <button className="btn primary" disabled={pending}>{pending ? 'Saving…' : submitLabel}</button>
        {state && (
          <span role="status" className={state.ok ? 'result ok' : 'result bad'}>{state.ok ? state.message : state.error}</span>
        )}
      </div>
    </form>
  );
}
