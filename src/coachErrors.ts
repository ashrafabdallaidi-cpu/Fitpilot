export interface CoachFailure {
  status: number | null; // the HTTP status the coach function answered with; null if it never answered
  message?: string;      // the function's own error text
  upstream?: number;     // the status Google's Gemini answered the function with
  offline?: boolean;
}

/** Turns a failed Ask-the-coach call into the actual reason, with a hint for whoever runs the Supabase project. */
export function explainCoachFailure(f: CoachFailure): string {
  if (f.offline) return 'No connection. Check your internet and try again.';
  switch (f.status) {
    case 404:
      return 'The coach is not set up yet: its function has not been deployed to the Supabase project. (Owner: run supabase functions deploy coach.)';
    case 401:
      return 'You are not signed in properly. Sign out, sign in again and retry.';
    case 400:
      return f.message || 'That question could not be sent. Try a shorter one.';
    case 500:
      if (/not configured/i.test(f.message ?? '')) {
        return 'The coach is not set up yet: no Gemini key has been added to the Supabase project. (Owner: run supabase secrets set GEMINI_API_KEY=your-key.)';
      }
      return 'The coach had an error on the server. Try again in a moment.';
    case 502:
      if (f.upstream === 400 || f.upstream === 401 || f.upstream === 403) return 'Google rejected the coach’s Gemini key. (Owner: check GEMINI_API_KEY is a valid Google AI Studio key.)';
      if (f.upstream === 429) return 'The free Gemini allowance is used up for now. Try again in a few minutes.';
      if (f.upstream === 404) return 'Google does not recognise the model name set for the coach. (Owner: check GEMINI_MODEL.)';
      return 'Google’s Gemini did not answer. Try again in a moment.';
    default:
      return f.status === null ? 'The coach could not be reached. Try again in a moment.' : `The coach could not be reached (error ${f.status}). Try again in a moment.`;
  }
}
