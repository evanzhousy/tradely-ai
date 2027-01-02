/**
 * Static check on page titles. Run from `apps/web`:
 *
 *   pnpm check-titles
 *
 * After a page loads, the root route sets its title again from its path, in the reader's language.
 * Fails (exit 1) when that would call an existing page "Page Not Found", when a page at a fixed
 * address is missing from `seo/pages.ts`, and when a page whose address has a parameter sets no
 * `head` of its own.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { localeOptions } from "@/i18n/messages";
import { localizedPageMetadata, notFoundTitle } from "@/seo/pages";

const ROUTES = fileURLToPath(new URL("../src/routes", import.meta.url));
const problems: string[] = [];
let pages = 0;

for (const file of readdirSync(ROUTES).sort()) {
	const source = readFileSync(join(ROUTES, file), "utf8");
	const id = source.match(/createFileRoute\(\s*"([^"]+)"/)?.[1];
	// Only routes that draw a page; `/$` is the not-found page itself.
	if (!id || id === "/$" || !/\n\tcomponent:/.test(source)) continue;
	pages += 1;
	// `options-traders_` is the file name's way to opt out of nesting; the address has no underscore.
	const path = id.replace(/_(?=\/|$)/g, "").replace(/(?<=.)\/$/, "");
	const hasParameter = path.includes("$");
	if (hasParameter && !/\n\thead:/.test(source))
		problems.push(`${file}: ${path} needs its own head`);
	for (const { value: locale } of localeOptions) {
		const metadata = localizedPageMetadata(
			path.replace(/\$\w+/g, "sample"),
			locale,
		);
		if (metadata?.title === notFoundTitle(locale))
			problems.push(`${file}: ${path} turns into "${metadata.title}" on load`);
		if (!hasParameter && !metadata)
			problems.push(`${file}: ${path} is not in seo/pages.ts (${locale})`);
	}
}

if (!pages) problems.push("No page routes were found");
if (problems.length) {
	console.error(problems.join("\n"));
	process.exit(1);
}
console.log(`${pages} page routes keep their own title after loading.`);
