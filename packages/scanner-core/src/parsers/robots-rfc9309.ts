import type { CrawlerPolicyEntry } from "@checkoutlint/shared";

/**
 * Strict RFC 9309 Robots Exclusion Protocol Parser
 * - Longest-path-match-wins (character length of matched pattern)
 * - Allow wins ties over Disallow
 * - Supports wildcard `*` and end-of-path anchor `$`
 * - Also extracts Cloudflare `Content-Signal:` and RSL 1.0 `License:` global directives.
 */

interface RobotRule {
  type: "allow" | "disallow";
  pattern: string;
}

interface RobotGroup {
  agents: string[];
  rules: RobotRule[];
  crawlDelay: number | null;
}

export interface ParsedRobotsTxt {
  groups: RobotGroup[];
  contentSignalRaw: string | null;
  contentSignal: {
    search: "yes" | "no" | "unset";
    aiInput: "yes" | "no" | "unset";
    aiTrain: "yes" | "no" | "unset";
  };
  rslLicenseUrls: string[];
  sitemaps: string[];
}

export function parseContentSignalValue(raw: string | null): ParsedRobotsTxt["contentSignal"] {
  const result: ParsedRobotsTxt["contentSignal"] = {
    search: "unset",
    aiInput: "unset",
    aiTrain: "unset",
  };
  if (!raw) return result;
  const regex = /\b(search|ai-input|ai-train)\s*=\s*(yes|no)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    const key = m[1]!.toLowerCase();
    const val = m[2]!.toLowerCase() as "yes" | "no";
    if (key === "search") result.search = val;
    if (key === "ai-input") result.aiInput = val;
    if (key === "ai-train") result.aiTrain = val;
  }
  return result;
}

export function parseRobotsTxt(text: string): ParsedRobotsTxt {
  const groups: RobotGroup[] = [];
  let current: RobotGroup | null = null;
  let sawRuleInCurrent = false;
  let contentSignalRaw: string | null = null;
  const rslLicenseUrls: string[] = [];
  const sitemaps: string[] = [];

  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    // Strip inline comments per RFC 9309
    const commentIdx = rawLine.indexOf("#");
    const line = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim();
    if (!line) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx <= 0) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (field === "user-agent") {
      if (!current || sawRuleInCurrent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
        sawRuleInCurrent = false;
      }
      if (value) current.agents.push(value.toLowerCase());
    } else if (field === "allow" || field === "disallow") {
      if (!current) continue;
      sawRuleInCurrent = true;
      // Empty Disallow means allow all per RFC 9309; skip empty pattern rules
      if (value === "") continue;
      current.rules.push({ type: field, pattern: value });
    } else if (field === "crawl-delay" && current) {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) current.crawlDelay = n;
    } else if (field === "content-signal" && value) {
      contentSignalRaw = contentSignalRaw ? `${contentSignalRaw}, ${value}` : value;
    } else if (field === "license" && /^https:\/\//i.test(value)) {
      rslLicenseUrls.push(value);
    } else if (field === "sitemap" && /^https?:\/\//i.test(value)) {
      sitemaps.push(value);
    }
  }

  return {
    groups,
    contentSignalRaw,
    contentSignal: parseContentSignalValue(contentSignalRaw),
    rslLicenseUrls,
    sitemaps,
  };
}

function matchesRobotsPattern(path: string, pattern: string): boolean {
  const anchored = pattern.endsWith("$");
  const core = anchored ? pattern.slice(0, -1) : pattern;
  // Escape regex metacharacters except `*`
  const escaped = core
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replaceAll("*", ".*");
  const re = new RegExp(`^${escaped}${anchored ? "$" : ""}`);
  return re.test(path);
}

export interface RobotsEvalResult {
  allowed: boolean;
  matchedRule: string | null;
  matchedGroup: string;
}

export function evaluateRobotsForAgent(
  parsed: ParsedRobotsTxt,
  userAgent: string,
  path: string
): RobotsEvalResult {
  const target = userAgent.toLowerCase();
  const specificGroups = parsed.groups.filter((g) => g.agents.includes(target));
  const wildcardGroups = parsed.groups.filter((g) => g.agents.includes("*"));

  const activeGroups = specificGroups.length > 0 ? specificGroups : wildcardGroups;
  const matchedGroup = specificGroups.length > 0 ? userAgent : wildcardGroups.length > 0 ? "*" : "none";

  if (activeGroups.length === 0) {
    return { allowed: true, matchedRule: "implicit_allow", matchedGroup: "none" };
  }

  let bestRule: RobotRule | null = null;
  let bestLen = -1;

  for (const group of activeGroups) {
    for (const rule of group.rules) {
      if (!matchesRobotsPattern(path, rule.pattern)) continue;
      const len = rule.pattern.length;
      if (len > bestLen || (len === bestLen && rule.type === "allow" && bestRule?.type === "disallow")) {
        bestLen = len;
        bestRule = rule;
      }
    }
  }

  if (!bestRule) {
    return { allowed: true, matchedRule: "implicit_allow", matchedGroup };
  }

  return {
    allowed: bestRule.type === "allow",
    matchedRule: `${bestRule.type === "allow" ? "Allow" : "Disallow"}: ${bestRule.pattern}`,
    matchedGroup,
  };
}

export const COMMERCE_AI_CRAWLERS: Array<{
  userAgent: string;
  operator: string;
  bucket: CrawlerPolicyEntry["bucket"];
  scored: boolean;
}> = [
  // Bucket 1 & 2: AI Search, Shopping & Live User Fetch (SCORED — 3 pts each for first 6 = 18 pts)
  { userAgent: "OAI-SearchBot", operator: "OpenAI", bucket: "ai_search_shopping", scored: true },
  { userAgent: "ChatGPT-User", operator: "OpenAI", bucket: "ai_live_user", scored: true },
  { userAgent: "Claude-SearchBot", operator: "Anthropic", bucket: "ai_search_shopping", scored: true },
  { userAgent: "Claude-User", operator: "Anthropic", bucket: "ai_live_user", scored: true },
  { userAgent: "PerplexityBot", operator: "Perplexity", bucket: "ai_search_shopping", scored: true },
  { userAgent: "Googlebot", operator: "Google", bucket: "ai_search_shopping", scored: true },
  { userAgent: "Perplexity-User", operator: "Perplexity", bucket: "ai_live_user", scored: false },
  // Bucket 3: AI Model Training Opt-Out Tokens (NEUTRAL — 0 penalty to block!)
  { userAgent: "GPTBot", operator: "OpenAI", bucket: "ai_training_opt_out", scored: false },
  { userAgent: "ClaudeBot", operator: "Anthropic", bucket: "ai_training_opt_out", scored: false },
  { userAgent: "Google-Extended", operator: "Google", bucket: "ai_training_opt_out", scored: false },
  { userAgent: "Applebot-Extended", operator: "Apple", bucket: "ai_training_opt_out", scored: false },
  { userAgent: "Meta-ExternalAgent", operator: "Meta", bucket: "ai_training_opt_out", scored: false },
];

export function evaluateCrawlerMatrix(parsed: ParsedRobotsTxt | null): CrawlerPolicyEntry[] {
  return COMMERCE_AI_CRAWLERS.map((bot) => {
    if (!parsed) {
      return {
        ...bot,
        rootAllowed: true,
        productsAllowed: true,
        matchedRule: "implicit_allow",
        matchedGroup: "none",
      };
    }
    const rootEval = evaluateRobotsForAgent(parsed, bot.userAgent, "/");
    const prodEval = evaluateRobotsForAgent(parsed, bot.userAgent, "/products/sample");
    return {
      ...bot,
      rootAllowed: rootEval.allowed,
      productsAllowed: prodEval.allowed,
      matchedRule: rootEval.matchedRule,
      matchedGroup: rootEval.matchedGroup,
    };
  });
}
