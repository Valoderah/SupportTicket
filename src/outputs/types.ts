/**
 * The end-of-call workflow uses this contract to turn ordered speech into
 * a typed result for integrations and a Markdown version for people.
 */
import type { TranscriptLine } from "../store.js";

export interface OutputGenerator<T> {
  /**
   * Produce one result after a call finishes or when the user regenerates it.
   * @param lines Final utterances in speaking order.
   * @returns The validated result and its Markdown representation.
   * @throws If generation fails or the provider returns unusable data.
   */
  generate(lines: readonly TranscriptLine[]): Promise<{ result: T; markdown: string }>;
}
