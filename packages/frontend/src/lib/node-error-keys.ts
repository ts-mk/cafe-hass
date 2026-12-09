import type { NodeValidationError } from '@cafe/shared';
import type { TFunction } from 'i18next';

/**
 * Translation keys (in the `errors` namespace) used as
 * `NodeValidationError.message` for node errors the frontend raises itself,
 * as opposed to the plain-English messages from the shared Zod schemas. They
 * must be translated before being displayed.
 */
export const NodeErrorKeys = {
  DUPLICATE_ID: 'validation.node.duplicateId',
} as const;

export type NodeErrorKey = (typeof NodeErrorKeys)[keyof typeof NodeErrorKeys];

const nodeErrorKeySet: ReadonlySet<string> = new Set(Object.values(NodeErrorKeys));

export function isNodeErrorKey(message: string): message is NodeErrorKey {
  return nodeErrorKeySet.has(message);
}

/**
 * Translates the messages that are translation keys; schema messages are
 * plain text and are passed through unchanged.
 */
export function translateNodeErrors(
  errors: readonly NodeValidationError[],
  t: TFunction<'errors'>
): NodeValidationError[] {
  return errors.map((e) => (isNodeErrorKey(e.message) ? { ...e, message: t(e.message) } : e));
}
