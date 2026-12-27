/** Before any schema is made: zod must not try `new Function` (see packages/shared/src/zodConfig.ts). */
import { z } from 'zod';

z.config({ jitless: true });
