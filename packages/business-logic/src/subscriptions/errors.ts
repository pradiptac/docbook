export class EntitlementError extends Error {
  readonly code = "PLAN_LIMIT_REACHED";
  readonly status = 402;
  readonly feature: string;
  readonly current: number;
  readonly limit: number;
  readonly upgradeUrl: string;

  constructor(input: {
    feature: string;
    current: number;
    limit: number;
    upgradeUrl: string;
    message?: string;
  }) {
    super(
      input.message ??
        "Your current plan limit has been reached.",
    );
    this.name = "EntitlementError";
    this.feature = input.feature;
    this.current = input.current;
    this.limit = input.limit;
    this.upgradeUrl = input.upgradeUrl;
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      feature: this.feature,
      current: this.current,
      limit: this.limit,
      upgradeUrl: this.upgradeUrl,
    };
  }
}
