import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import type { Source } from "./finding";

export type Page = Source & { text: string };

const MAX_BYTES = 4_000_000;
const MAX_TEXT_CHARACTERS = 15_000;
/** Shorter pages are usually cookie walls or need a browser to load. */
const MIN_TEXT_CHARACTERS = 400;
const MAX_REDIRECTS = 6;
const TIMEOUT_MS = 12_000;

// Links come from the web, so never let them reach this machine or its network.
const privateAddresses = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["224.0.0.0", 3],
] as const) {
  privateAddresses.addSubnet(address, prefix, "ipv4");
}
for (const [address, prefix] of [
  ["::", 127],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  privateAddresses.addSubnet(address, prefix, "ipv6");
}

async function assertPublic({ protocol, hostname }: URL) {
  if (protocol !== "http:" && protocol !== "https:") {
    throw new Error(`Unsupported address: ${protocol}`);
  }
  const host = hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true });
  for (const { address, family } of addresses) {
    if (privateAddresses.check(address, family === 6 ? "ipv6" : "ipv4")) {
      throw new Error(`${hostname} is not a public address.`);
    }
  }
}

async function open(address: string, signal: AbortSignal) {
  let url = new URL(address);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url);
    const response = await fetch(url, {
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PageReader/1.0)",
        Accept: "text/html,text/plain;q=0.9",
      },
      signal,
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) {
      return { url, response };
    }
    await response.body?.cancel();
    url = new URL(location, url);
  }
  throw new Error("Too many redirects.");
}

async function readBytes(response: Response): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error("The page is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  szlig: "ß",
  oslash: "ø",
  Oslash: "Ø",
  aelig: "æ",
  AElig: "Æ",
};
const ACCENTS: Record<string, string> = {
  grave: "\u0300",
  acute: "\u0301",
  circ: "\u0302",
  tilde: "\u0303",
  uml: "\u0308",
  ring: "\u030a",
  cedil: "\u0327",
};

const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    if (name.startsWith("#")) {
      const code = /^#x/i.test(name)
        ? Number.parseInt(name.slice(2), 16)
        : Number(name.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    const accent = ACCENTS[name.slice(1)];
    return NAMED[name] ?? (accent && (name[0] + accent).normalize()) ?? entity;
  });

const tidy = (text: string) =>
  decode(text)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n\s*/g, "\n")
    .trim();

/** The readable text of a web page, without menus, scripts and markup. */
export function htmlToText(html: string): { title: string; text: string } {
  const title = tidy(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  const toText = (part: string) =>
    tidy(
      part
        .replace(
          /<(nav|header|footer|aside|form|button|select)\b[\s\S]*?<\/\1\s*>/gi,
          " ",
        )
        .replace(/\s+/g, " ")
        .replace(
          /<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|th|table|blockquote|section|article|figure|figcaption|pre|dd|dt)\b[^>]*>/gi,
          "\n",
        )
        .replace(/<[^>]*>/g, ""),
    );
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /<(script|style|noscript|template|svg|iframe|head)\b[\s\S]*?<\/\1\s*>/gi,
      " ",
    );
  const main = /<(main|article)\b[\s\S]*<\/\1\s*>/i.exec(body)?.[0];
  const mainText = main ? toText(main) : "";
  return {
    title,
    text: mainText.length >= MIN_TEXT_CHARACTERS ? mainText : toText(body),
  };
}

/** Download a web page and return its text and final address. */
export async function readPage(
  address: string,
  signal: AbortSignal,
): Promise<Page> {
  const { url, response } = await open(
    address,
    AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  );
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !/^text\/(html|plain)|xhtml/i.test(type)) {
    await response.body?.cancel();
    throw new Error(
      `Could not read ${url.hostname} (${response.status} ${type}).`,
    );
  }
  const bytes = await readBytes(response);
  const charset =
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(
      bytes.toString("latin1", 0, 2048),
    )?.[1] ??
    "utf-8";
  const source = new TextDecoder(charset).decode(bytes);
  const { title, text } = /^text\/plain/i.test(type)
    ? { title: "", text: source.trim() }
    : htmlToText(source);
  if (text.length < MIN_TEXT_CHARACTERS) {
    throw new Error(`${url.hostname} has no readable text.`);
  }
  url.hash = "";
  return {
    url: url.href,
    title: title || url.hostname,
    text: text.slice(0, MAX_TEXT_CHARACTERS),
  };
}
