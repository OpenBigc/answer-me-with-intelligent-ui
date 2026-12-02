import React, { useEffect, useRef } from "react";
import katex from "katex";

const MATH_TOKEN_RE = /(\$\$[\s\S]+?\$\$)|(\$(?!\s)(?:\\.|[^$\\\n])+(?<!\s)\$)/g;
const SKIP_TAGS = new Set([
  "CODE",
  "PRE",
  "SCRIPT",
  "STYLE",
  "TEXTAREA",
  "INPUT",
  "SVG",
  "MATH",
  "IFRAME",
]);

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.classList.contains("katex") || cur.classList.contains("amiui-math-rendered")) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function renderTexSpan(tex: string, displayMode: boolean): HTMLElement {
  const host = document.createElement(displayMode ? "div" : "span");
  host.className = displayMode
    ? "amiui-math-rendered amiui-math-block"
    : "amiui-math-rendered amiui-math-inline";
  host.innerHTML = katex.renderToString(tex.trim(), {
    displayMode,
    throwOnError: false,
    trust: false,
    strict: "ignore",
    output: "htmlAndMathml",
  });
  return host;
}

function countUnescapedDollars(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "$" && (i === 0 || text[i - 1] !== "\\")) {
      count++;
    }
  }
  return count;
}

/**
 * Markdown parsers often consume LaTeX subscript underscores (`_`) inside `$...$`
 * as `<em>...</em>` emphasis tags (e.g. `$m\theta_i$ ... $(m-n)\theta_i$` or
 * `$(R_m q)^T (R_n k)$`), splitting the `$...$` across DOM nodes.
 * Walk each container's direct children tracking open-`$` parity; whenever an
 * `<em>` is encountered while inside an unclosed `$...$` span, restore its
 * surrounding `_` delimiters and normalize adjacent text nodes.
 */
function healMarkdownItalicsInsideMath(root: HTMLElement): void {
  const candidates = new Set<HTMLElement>();
  const ems = root.querySelectorAll("em");
  for (const em of ems) {
    const parent = em.parentElement;
    if (!parent || shouldSkipElement(parent)) continue;
    if (parent.textContent && parent.textContent.includes("$")) {
      candidates.add(parent);
    }
  }

  for (const parent of candidates) {
    let inMath = false;
    let mutated = false;
    const children = Array.from(parent.childNodes);

    for (const child of children) {
      if (child.nodeType === Node.TEXT_NODE) {
        const val = child.nodeValue ?? "";
        if (countUnescapedDollars(val) % 2 === 1) {
          inMath = !inMath;
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (el.tagName === "EM" && inMath) {
          const restored = `_${el.textContent ?? ""}_`;
          if (countUnescapedDollars(restored) % 2 === 1) {
            inMath = !inMath;
          }
          parent.replaceChild(document.createTextNode(restored), el);
          mutated = true;
        } else if (el.textContent && countUnescapedDollars(el.textContent) % 2 === 1) {
          inMath = !inMath;
        }
      }
    }

    if (mutated) {
      parent.normalize();
    }
  }
}

/**
 * Hydrates inline `$...$` and block `$$...$$` LaTeX expressions inside prose
 * text nodes (e.g. `Text(...)` and `Markdown(...)`) using bundled offline KaTeX,
 * while skipping `<code>`, `<pre>`, `<svg>`, and already-rendered `.katex` trees.
 */
export function renderInlineMathInElement(root: HTMLElement): void {
  healMarkdownItalicsInsideMath(root);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];

  let node: Node | null = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    const value = textNode.nodeValue;
    if (value && value.includes("$") && !shouldSkipElement(textNode.parentElement)) {
      MATH_TOKEN_RE.lastIndex = 0;
      if (MATH_TOKEN_RE.test(value)) {
        targets.push(textNode);
      }
    }
    node = walker.nextNode();
  }

  for (const textNode of targets) {
    const value = textNode.nodeValue ?? "";
    const parent = textNode.parentNode;
    if (!parent) continue;

    const frag = document.createDocumentFragment();
    let lastIndex = 0;
    MATH_TOKEN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = MATH_TOKEN_RE.exec(value)) !== null) {
      if (match.index > lastIndex) {
        frag.appendChild(document.createTextNode(value.slice(lastIndex, match.index)));
      }
      if (match[1]) {
        // $$...$$ display math
        frag.appendChild(renderTexSpan(match[1].slice(2, -2), true));
      } else if (match[2]) {
        // $...$ inline math
        frag.appendChild(renderTexSpan(match[2].slice(1, -1), false));
      }
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < value.length) {
      frag.appendChild(document.createTextNode(value.slice(lastIndex)));
    }

    parent.replaceChild(frag, textNode);
  }
}

export function InlineMathEnhancer({
  children,
  watchKey,
}: {
  children: React.ReactNode;
  watchKey: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let scheduled = false;
    const run = () => {
      scheduled = false;
      renderInlineMathInElement(el);
    };

    run();

    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(run);
    });
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [watchKey]);

  return <div ref={containerRef}>{children}</div>;
}
