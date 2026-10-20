/** Raised by pure engines when an input cannot produce a meaningful result. The API maps it to HTTP 422. */
export class DomainError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "DomainError";
  }
}
