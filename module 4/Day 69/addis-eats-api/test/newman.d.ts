declare module 'newman' {
  export interface NewmanRunOptions {
    collection: string | Record<string, unknown>;
    environment?: string | Record<string, unknown>;
    envVar?: Array<{ key: string; value: string }>;
    reporters?: string[];
    reporter?: Record<string, unknown>;
  }

  export interface NewmanRunSummary {
    run: {
      failures: Array<{ error?: { message?: string }; source?: { name?: string } }>;
      stats: {
        assertions: { total: number; failed: number };
        requests: { total: number };
      };
    };
  }

  const newman: {
    run(
      options: NewmanRunOptions,
      callback: (err: Error | null, summary: NewmanRunSummary) => void,
    ): void;
  };
  export default newman;
}
