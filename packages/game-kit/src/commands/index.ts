/** The app's one command engine (docs/movenwow-connect/NAVIGATION_COMMAND_ENGINE.md). */
import { diagLog } from '../diag/remoteLog';
import { createCommands } from './engine';
import type { CommandContext, CommandId, CommandSource } from './ids';

export const commands = createCommands(() => performance.now());
commands.listen((command, source, status) => diagLog('command', { command, source, status }));

export const dispatchCommand = (
  command: CommandId,
  context: CommandContext,
  source: CommandSource,
) => commands.dispatch(command, context, source);

export type { CommandContext, CommandId, CommandSource } from './ids';
export type { Handlers, Outcome, Words } from './engine';
