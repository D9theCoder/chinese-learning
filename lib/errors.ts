/**
 * An error written for the learner. Its message is an English source string
 * that the UI translates and shows; any other error gets a generic message.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

/** The learner-facing message of an error, or null when it has none. */
export function userMessage(error: unknown): string | null {
  return error instanceof UserFacingError ? error.message : null;
}
