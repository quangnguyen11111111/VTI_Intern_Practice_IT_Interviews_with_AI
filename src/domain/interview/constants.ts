// Single source of truth for the fixed question count. AI prompts, output
// schemas, submission validators and the workflow/outbox path all assert this
// number independently; drifting any one of them out of sync breaks a real
// interview session, so every check must import this instead of a literal.
export const QUESTION_COUNT = 5;
