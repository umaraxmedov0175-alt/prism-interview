// Message is safe to show to users.
export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}
