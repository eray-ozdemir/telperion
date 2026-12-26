import { buffer, connect, debounceTime, OperatorFunction } from "rxjs";

/**
 * Buffers the source Observable values until `dueTime` has passed without another value being emitted.
 *
 * Collects values as an array, and emits that array once the source has been silent for `dueTime`.
 * When the source completes, the values still waiting are emitted right away (an empty array if there are none).
 * The source is subscribed to once.
 *
 * @param dueTime The timeout duration in milliseconds (or the time unit determined by the scheduler's clock) for the window of time required to wait for emission silence before emitting the buffered array.
 * @returns An Observable that emits an array of values from the source Observable that were emitted within the specified time span.
 */
export function debounceTimeBuffer<T>(dueTime: number): OperatorFunction<T, T[]> {
  return connect(shared => shared.pipe(buffer(shared.pipe(debounceTime(dueTime)))));
}
