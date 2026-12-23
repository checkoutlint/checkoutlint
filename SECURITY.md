# Security Policy

CheckoutLint is operated by **Sohail Digital LLC** as a passive, read-only public protocol readiness utility for web checkouts, digital wallets, and agentic commerce. We take the security of our scanner, CLI, GitHub Action, API, and user monitor configurations seriously.

## Supported Versions

| Component | Supported Version |
| :--- | :--- |
| `checkoutlint` CLI & GitHub Action | `0.2.x` |
| Live API & MCP Server (`https://checkoutlint.dev/api/v1/*`) | Current production deployment |
| `@checkoutlint/scanner-core` | Latest `main` |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report security issues privately to:
- **Email:** `contact@checkoutlint.dev` (or `abuse@checkoutlint.dev` for scanning/crawler abuse reports)
- **Subject line:** `[SECURITY] Brief description of issue`

Please include:
- Steps to reproduce or a minimal proof of concept
- Affected endpoint, package, or component
- Potential impact and suggested remediation (if known)

### Response Timeline

- **Acknowledgement:** Within 48 hours
- **Triage & Assessment:** Within 5 business days
- **Coordinated Disclosure:** We work with reporters to verify patches before public disclosure and credit reporters in our release notes upon request.

## Passive-Only Scanner Security Architecture

CheckoutLint is explicitly designed to be safe for both scanned storefronts and our own infrastructure:

1. **Passive HTTP `GET`/`HEAD` Only:** Scans strictly issue at most `12` unauthenticated read-only requests on standard HTTP/HTTPS ports (`80`/`443`). CheckoutLint never submits forms, executes third-party checkout JavaScript, authenticates, brute-forces paths, or probes non-standard ports.
2. **Edge WAF Respect (Zero Bypass Attempts):** If an origin returns an edge bot challenge or rate-limit response (`HTTP 403`, `429`, `503`, or Cloudflare/Akamai/DataDome challenge headers), scanning halts immediately and emits neutral `N/A — Edge WAF Active`.
3. **SSRF Firewall on Every Redirect Hop:** Both the Cloudflare Workers scanner and the Node.js CLI validate hostnames and resolved IP addresses before every outbound fetch and every redirect hop, rejecting private RFC 1918 ranges, loopback (`127.0.0.0/8`, `::1`), CGNAT (`100.64.0.0/10`), link-local/cloud metadata (`169.254.0.0/16`, `fe80::/10`), and IPv6 ULA (`fc00::/7`).
4. **Encrypted Monitor Secrets & Cookieless Public Utility:**
   - Pro/Agency Slack, Discord, and generic webhook URLs are encrypted at rest using **AES-256-GCM**.
   - Authenticated dashboard sessions use salted **SHA-256** magic-link tokens (`HttpOnly`, `Secure`, `SameSite=Lax`).
   - Free public scans set zero tracking cookies and persist zero raw visitor IP addresses.

## Instant Domain Opt-Out

Site operators who prefer their domain not appear in public CheckoutLint reports or indexes can opt out at any time for free at [https://checkoutlint.dev/opt-out](https://checkoutlint.dev/opt-out) (returns `HTTP 410 Gone` and removes cached snapshots immediately).
