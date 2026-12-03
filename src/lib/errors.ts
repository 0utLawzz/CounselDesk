/**
 * Purpose: Centralized error handling and user-facing error code mapping.
 * Related feature: Error Handling & Troubleshooting (Blueprint Section 23).
 * Expected behavior: Translates technical errors into safe, actionable user messages with a reference ID.
 */

export interface AppErrorDetails {
  errorId: string;
  code: number | string;
  userMessage: string;
  canRetry: boolean;
}

function generateErrorId(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ERR-${rand}`;
}

export function mapAppError(error: unknown, context?: string): AppErrorDetails {
  const errorId = generateErrorId();
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return {
      errorId,
      code: 403,
      userMessage: 'Access denied. Your account does not have permission for this action.',
      canRetry: false,
    };
  }
  if (lower.includes('unauthenticated') || lower.includes('auth/')) {
    return {
      errorId,
      code: 401,
      userMessage: 'Sign-in required or session expired. Please sign in again.',
      canRetry: true,
    };
  }
  if (lower.includes('not-found') || lower.includes('404')) {
    return {
      errorId,
      code: 404,
      userMessage: 'The requested record could not be found.',
      canRetry: false,
    };
  }
  if (lower.includes('already-exists') || lower.includes('duplicate') || lower.includes('409')) {
    return {
      errorId,
      code: 409,
      userMessage: 'A conflicting or duplicate record already exists.',
      canRetry: false,
    };
  }
  if (lower.includes('too large') || lower.includes('resource-exhausted') || lower.includes('413')) {
    return {
      errorId,
      code: 413,
      userMessage: 'File or payload is too large. Please compress or upload a smaller file (under 750 KB).',
      canRetry: false,
    };
  }
  if (lower.includes('invalid-argument') || lower.includes('validation') || lower.includes('422')) {
    return {
      errorId,
      code: 422,
      userMessage: context ? `${context}: Please check the required fields and try again.` : 'Validation failed. Check your input fields.',
      canRetry: false,
    };
  }
  if (lower.includes('network') || lower.includes('offline') || lower.includes('unavailable') || lower.includes('failed to fetch')) {
    return {
      errorId,
      code: 'NETWORK',
      userMessage: 'Connection warning: Unable to reach the cloud database. Check your internet connection and retry.',
      canRetry: true,
    };
  }

  console.error(`[${errorId}] ${context ?? 'Application error'}:`, error);
  return {
    errorId,
    code: 500,
    userMessage: context
      ? `${context} could not be completed. Reference: ${errorId}.`
      : `An unexpected error occurred. Reference: ${errorId}.`,
    canRetry: true,
  };
}
