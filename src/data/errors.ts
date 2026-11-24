/**
 * A change refused by a rule of the app. Its message is written for the user
 * and can be shown as is.
 */
export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataError';
  }
}
