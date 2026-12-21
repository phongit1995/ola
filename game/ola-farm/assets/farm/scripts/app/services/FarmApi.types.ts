/** Every Ola API answer has this shape; anything else came from a proxy in between. */
export interface ApiEnvelope {
  success: boolean;
  data?: unknown;
  code?: string;
}
