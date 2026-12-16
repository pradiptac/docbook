/**
 * Lightweight OpenTelemetry hooks (D-053).
 * When OTEL_EXPORTER_OTLP_ENDPOINT is unset, spans are no-ops.
 */

export type SpanAttributes = Record<string, string | number | boolean | undefined>;

type ActiveSpan = {
  setAttribute(key: string, value: string | number | boolean): void;
  end(): void;
  recordException(err: unknown): void;
};

const noopSpan: ActiveSpan = {
  setAttribute() {},
  end() {},
  recordException() {},
};

function otelEnabled(): boolean {
  return Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim());
}

/** Start a named span. Always safe — never throws. */
export function startSpan(name: string, attrs?: SpanAttributes): ActiveSpan {
  if (!otelEnabled()) return noopSpan;
  const started = Date.now();
  const localAttrs: Record<string, string | number | boolean> = {
    "span.name": name,
  };
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined) localAttrs[k] = v;
    }
  }
  // Console exporter stub until full @opentelemetry/sdk-node is wired in workers.
  if (process.env.OTEL_LOG_SPANS === "1") {
    console.info("[otel] start", name, localAttrs);
  }
  return {
    setAttribute(key, value) {
      localAttrs[key] = value;
    },
    recordException(err) {
      localAttrs["error"] = err instanceof Error ? err.message : String(err);
    },
    end() {
      localAttrs["duration_ms"] = Date.now() - started;
      if (process.env.OTEL_LOG_SPANS === "1") {
        console.info("[otel] end", name, localAttrs);
      }
    },
  };
}

export async function withSpan<T>(
  name: string,
  fn: (span: ActiveSpan) => Promise<T>,
  attrs?: SpanAttributes,
): Promise<T> {
  const span = startSpan(name, attrs);
  try {
    return await fn(span);
  } catch (err) {
    span.recordException(err);
    throw err;
  } finally {
    span.end();
  }
}
