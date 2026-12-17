/**
 * Must be the first import in main.ts. zod 4 probes `new Function('')` to
 * decide whether JIT parsing is allowed; under our CSP (no 'unsafe-eval')
 * that caught probe is still reported as a `securitypolicyviolation`.
 * Disabling JIT skips the probe and costs nothing at our message sizes.
 */
import { z } from 'zod';

z.config({ jitless: true });
