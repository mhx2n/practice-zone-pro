import DOMPurify from "dompurify";

// Matches full URLs (https://...), www links, and Telegram style links (t.me/...).
const URL_PATTERN = /((?:https?:\/\/|www\.)[^\s<>"'`]+|(?:t\.me|telegram\.me)\/[^\s<>"'`]+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}"'।]+$/;

function toHref(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url.replace(/^\/+/, "")}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sanitises notice HTML and turns plain URLs inside the text into clickable
 * links. Existing anchors are kept and get safe target/rel attributes.
 */
export function linkifyHtml(html: string): string {
  const safe = DOMPurify.sanitize(html || "", { ADD_ATTR: ["target", "rel"] });
  const hasMarkup = /<[a-z][\s\S]*>/i.test(safe);
  const source = hasMarkup ? safe : escapeHtml(safe).replace(/\r?\n/g, "<br/>");

  if (typeof document === "undefined") return source;

  const doc = new DOMParser().parseFromString(`<div id="notice-root">${source}</div>`, "text/html");
  const root = doc.getElementById("notice-root");
  if (!root) return source;

  // Make links that were added with the editor open safely in a new tab.
  root.querySelectorAll("a").forEach((anchor) => {
    const href = anchor.getAttribute("href") || "";
    if (!/^(https?:|mailto:|tel:|\/)/i.test(href)) {
      anchor.removeAttribute("href");
      return;
    }
    if (/^https?:/i.test(href)) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer nofollow");
    }
  });

  const textNodes: Text[] = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const text = node.nodeValue || "";
    if (!text.trim()) continue;
    if (node.parentElement?.closest("a")) continue;
    URL_PATTERN.lastIndex = 0;
    if (URL_PATTERN.test(text)) textNodes.push(node);
  }

  for (const node of textNodes) {
    const text = node.nodeValue || "";
    const frag = doc.createDocumentFragment();
    let lastIndex = 0;
    URL_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = URL_PATTERN.exec(text)) !== null) {
      const raw = match[0];
      const trailing = raw.match(TRAILING_PUNCTUATION)?.[0] ?? "";
      const url = trailing ? raw.slice(0, raw.length - trailing.length) : raw;

      if (match.index > lastIndex) {
        frag.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
      }

      const anchor = doc.createElement("a");
      anchor.setAttribute("href", toHref(url));
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer nofollow");
      anchor.className = "text-primary underline underline-offset-2 break-all";
      anchor.textContent = url;
      frag.appendChild(anchor);

      if (trailing) frag.appendChild(doc.createTextNode(trailing));
      lastIndex = match.index + raw.length;
    }

    if (lastIndex < text.length) {
      frag.appendChild(doc.createTextNode(text.slice(lastIndex)));
    }
    node.replaceWith(frag);
  }

  return root.innerHTML;
}
