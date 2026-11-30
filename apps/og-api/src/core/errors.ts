export type ErrorCode =
  | 'title_required'
  | 'param_too_long'
  | 'invalid_param'
  | 'unknown_template'
  | 'invalid_key'
  | 'invalid_signature'
  | 'signature_required'
  | 'expired'
  | 'origin_not_allowed'
  | 'plan_required'
  | 'not_found'
  | 'uri_too_long'
  | 'method_not_allowed'
  | 'key_exists'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'render_failed';

export const ERROR_STATUS: Record<ErrorCode, number> = {
  title_required: 400,
  param_too_long: 400,
  invalid_param: 400,
  unknown_template: 400,
  invalid_key: 401,
  invalid_signature: 400,
  signature_required: 401,
  expired: 403,
  origin_not_allowed: 403,
  plan_required: 403,
  not_found: 404,
  uri_too_long: 414,
  method_not_allowed: 405,
  key_exists: 409,
  rate_limited: 429,
  quota_exceeded: 429,
  render_failed: 500,
};

export class ApiError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly param?: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.status = ERROR_STATUS[code];
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.param ? { param: this.param } : {}),
        docs: '/docs#errors',
      },
    };
  }
}
