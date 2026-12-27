/**
 * zod 4 tries `new Function('')` when the first schema is made. Our security policy forbids that,
 * and reports even the caught try. So every module that makes schemas imports this (or its own
 * package's copy) first: the bundler may run any of them before the app's entry point.
 */
import { z } from 'zod';

z.config({ jitless: true });
