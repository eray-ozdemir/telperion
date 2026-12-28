/**
 * Compares two nodes by their place in the document, for `sort`: the one that comes first in a
 * depth-first walk sorts first. Nodes in different shadow trees or documents get a consistent but
 * arbitrary order, as `compareDocumentPosition` gives it.
 *
 * ```ts
 * import { documentOrder } from '@telperion/dom-utils/element/document-order';
 *
 * const ordered = [...registered].sort(documentOrder);
 * ```
 *
 * @param a A node
 * @param b Another node
 * @returns A negative number when `a` comes first, a positive one otherwise
 */
export function documentOrder(a: Node, b: Node): number {
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}
