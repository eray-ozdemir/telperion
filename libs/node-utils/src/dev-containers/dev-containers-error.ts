/** What a failed command left, for a {@link DevContainersError} */
export interface DevContainersFailure {
  readonly exitCode?: number | null;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly cause?: unknown;
}

/**
 * #### Dev Containers Error
 *
 * The error of {@link DevContainers} when the environment cannot be read, when it has no such address or running
 * container, and when a command in a container fails. `exitCode`, `stdout` and `stderr` are those of the command that
 * failed; `exitCode` is `null` when a command did not start or was ended (a timeout), and when no command ran.
 */
export class DevContainersError extends Error {
  override readonly name = 'DevContainersError';

  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;

  /**
   * @param message What is wrong
   * @param result Of the command that failed, if there was one
   */
  constructor(message: string, { exitCode = null, stdout = '', stderr = '', cause }: DevContainersFailure = {}) {
    super(message, { cause });
    this.exitCode = exitCode;
    this.stdout = stdout;
    this.stderr = stderr;
  }
}
