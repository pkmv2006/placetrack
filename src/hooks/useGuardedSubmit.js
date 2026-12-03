import { useCallback, useRef, useState } from 'react';

/**
 * Executes an asynchronous save/mutation behind a synchronous mutex ref so
 * rapid double-clicks cannot trigger duplicate submissions.
 */
export async function executeGuardedSubmit({
  lockRef,
  action,
  onStart,
  onSuccess,
  onError,
  onFinally,
  fallbackError = 'Unable to save changes. Please try again.',
}) {
  if (lockRef?.current) {
    return { ok: false, skipped: true };
  }
  if (lockRef) {
    lockRef.current = true;
  }
  onStart?.();
  try {
    const result = await action();
    await onSuccess?.(result);
    return { ok: true, skipped: false, result };
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : fallbackError;
    onError?.(message, err);
    return { ok: false, skipped: false, error: message };
  } finally {
    if (lockRef) {
      lockRef.current = false;
    }
    onFinally?.();
  }
}

/**
 * Shared React hook for guarded async form submissions with inline error tracking.
 */
export function useGuardedSubmit({ fallbackError = 'Unable to save changes. Please try again.' } = {}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const inFlightRef = useRef(false);

  const clearError = useCallback(() => {
    setSubmitError('');
  }, []);

  const reset = useCallback(() => {
    inFlightRef.current = false;
    setIsSubmitting(false);
    setSubmitError('');
  }, []);

  const run = useCallback(
    async (action, { onSuccess, onError } = {}) =>
      executeGuardedSubmit({
        lockRef: inFlightRef,
        action,
        onStart: () => {
          setSubmitError('');
          setIsSubmitting(true);
        },
        onSuccess,
        onError: (msg, err) => {
          setSubmitError(msg);
          onError?.(msg, err);
        },
        onFinally: () => {
          setIsSubmitting(false);
        },
        fallbackError,
      }),
    [fallbackError]
  );

  return {
    isSubmitting,
    submitError,
    setSubmitError,
    clearError,
    reset,
    run,
  };
}
