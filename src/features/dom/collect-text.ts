import { SKIP_TAG_NAMES } from '@/shared/constants';
import { isChromeNode } from '@/features/dom/content-root';
import { isActionLabelElement, isNonReadableChromeNode } from '@/features/dom/skip-zones';
import { isVisuallyHidden } from '@/features/dom/visibility';
import { getViewportPosition } from '@/features/dom/viewport';
import { needsChildViewportProbe } from '@/features/dom/visual-layout';

const DEFAULT_TEXT_NODES_PER_SLICE = 250;
const MIN_TEXT_NODES_PER_SLICE = 1;
const MAX_COLLECTION_SLICE_MS = 8;

function isEditableElement(element: Element): boolean {
  if (element instanceof HTMLElement && element.isContentEditable) {
    return true;
  }
  const attr = element.getAttribute('contenteditable');
  return attr !== null && attr.toLowerCase() !== 'false';
}

type SkipCache = WeakMap<Element, boolean>;

/**
 * Skip rules other than visibility are inherited from ancestors, so walking up
 * the tree once per element and memoizing the result is equivalent to
 * re-walking the chain for every check. Collections call this for every element
 * and text parent, which made plain scrolling noticeably expensive on long
 * feeds. Visibility stays a per-element check: `checkVisibility` already
 * accounts for ancestors, and a descendant may override an ancestor's
 * `visibility: hidden`.
 */
function isInheritedSkip(element: Element | null, cache: SkipCache): boolean {
  if (!element) {
    return false;
  }
  // The document root is never itself a reason to skip, and the ancestor
  // checks below stop before it.
  if (element === document.documentElement) {
    return false;
  }

  const cached = cache.get(element);
  if (cached !== undefined) {
    return cached;
  }

  let skip = false;
  if (SKIP_TAG_NAMES.has(element.tagName)) {
    skip = !(element.tagName === 'BUTTON' && isActionLabelElement(element));
  }
  if (!skip) {
    skip = isEditableElement(element);
  }
  if (!skip) {
    skip = isChromeNode(element);
  }
  if (!skip) {
    skip = isNonReadableChromeNode(element);
  }
  if (!skip) {
    skip = isInheritedSkip(element.parentElement, cache);
  }

  cache.set(element, skip);
  return skip;
}

function isSkipped(element: Element | null, cache: SkipCache): boolean {
  if (!element) {
    return false;
  }
  return isInheritedSkip(element, cache) || isVisuallyHidden(element);
}

export function shouldSkipElement(element: Element | null): boolean {
  if (!element) {
    return true;
  }
  return isSkipped(element, new WeakMap());
}

export function isMeaningfulText(text: string | null | undefined): boolean {
  return Boolean(text && text.trim().length > 0);
}

export type CollectedTextNode = {
  node: Text;
  text: string;
};

export type CollectTextNodesOptions = {
  viewportMarginPx?: number;
  onDeferSubtree?: (element: Element) => void;
  isInScope?: (element: Element | null) => boolean;
};

export type ChunkedCollectTextNodesOptions = Pick<CollectTextNodesOptions, 'isInScope'> & {
  signal?: AbortSignal;
};

function walkShadowRoots(element: Element, walk: (child: Element) => void): void {
  const shadow = element.shadowRoot;
  if (!shadow) {
    return;
  }

  for (const child of shadow.children) {
    if (child instanceof Element) {
      walk(child);
    }
  }
}

function walkChildren(element: Element, walk: (child: Element) => void): void {
  for (const child of element.children) {
    walk(child);
  }
  walkShadowRoots(element, walk);
}

function collectAllTextNodes(
  root: ParentNode,
  isInScope?: (element: Element | null) => boolean,
): CollectedTextNode[] {
  const walker = createTextNodeWalker(root, isInScope);
  const collected: CollectedTextNode[] = [];
  let current = walker.nextNode();
  while (current) {
    collected.push(toCollectedTextNode(current));
    current = walker.nextNode();
  }
  return collected;
}

function createTextNodeWalker(
  root: ParentNode,
  isInScope?: (element: Element | null) => boolean,
): TreeWalker {
  const skipCache: SkipCache = new WeakMap();
  return document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const textNode = node as Text;
      if (!isMeaningfulText(textNode.textContent)) {
        return NodeFilter.FILTER_REJECT;
      }
      const parent = textNode.parentElement;
      if (isSkipped(parent, skipCache) || (isInScope && !isInScope(parent))) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
}

function toCollectedTextNode(node: Node): CollectedTextNode {
  const textNode = node as Text;
  return { node: textNode, text: textNode.textContent ?? '' };
}

function yieldToBrowser(): Promise<void> {
  if (typeof MessageChannel === 'undefined') {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      channel.port2.close();
      resolve();
    };
    channel.port2.postMessage(undefined);
  });
}

export async function collectTextNodesInChunks(
  root: ParentNode,
  options: ChunkedCollectTextNodesOptions,
  onBatch: (batch: CollectedTextNode[]) => void,
  maxNodesPerChunk = DEFAULT_TEXT_NODES_PER_SLICE,
): Promise<number> {
  const walker = createTextNodeWalker(root, options.isInScope);
  const chunkSize = Math.max(MIN_TEXT_NODES_PER_SLICE, Math.floor(maxNodesPerChunk));
  let totalMs = 0;
  let done = false;

  while (!done && !options.signal?.aborted) {
    const startedAt = performance.now();
    const batch: CollectedTextNode[] = [];
    while (
      !options.signal?.aborted
      && batch.length < chunkSize
      && performance.now() - startedAt < MAX_COLLECTION_SLICE_MS
    ) {
      const current = walker.nextNode();
      if (!current) {
        done = true;
        break;
      }
      batch.push(toCollectedTextNode(current));
    }
    totalMs += performance.now() - startedAt;
    if (batch.length > 0) {
      onBatch(batch);
    }
    if (!done && !options.signal?.aborted) {
      await yieldToBrowser();
    }
  }

  return totalMs;
}

function collectViewportTextNodes(
  root: Element,
  marginPx: number,
  onDeferSubtree?: (element: Element) => void,
  isInScope?: (element: Element | null) => boolean,
): CollectedTextNode[] {
  const collected: CollectedTextNode[] = [];
  const skipCache: SkipCache = new WeakMap();

  function walk(element: Element): void {
    if (isSkipped(element, skipCache)) {
      return;
    }

    const position = getViewportPosition(element, marginPx);
    if (position === 'below') {
      if (needsChildViewportProbe(element)) {
        walkChildren(element, walk);
        return;
      }
      onDeferSubtree?.(element);
      return;
    }

    if (position === 'above') {
      if (needsChildViewportProbe(element)) {
        walkChildren(element, walk);
      } else {
        onDeferSubtree?.(element);
      }
      return;
    }

    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const textNode = child as Text;
        if (!isMeaningfulText(textNode.textContent)) {
          continue;
        }
        const parent = textNode.parentElement;
        if (!parent
          || isSkipped(parent, skipCache)
          || position !== 'near'
          || (isInScope && !isInScope(parent))) {
          continue;
        }
        collected.push({
          node: textNode,
          text: textNode.textContent ?? '',
        });
        continue;
      }

      if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child as Element);
      }
    }

    walkShadowRoots(element, walk);
  }

  walk(root);
  return collected;
}

export function collectTextNodes(
  root: ParentNode,
  options?: CollectTextNodesOptions,
): CollectedTextNode[] {
  const marginPx = options?.viewportMarginPx;
  if (marginPx === undefined || !(root instanceof Element)) {
    return collectAllTextNodes(root, options?.isInScope);
  }

  return collectViewportTextNodes(
    root,
    marginPx,
    options?.onDeferSubtree,
    options?.isInScope,
  );
}
