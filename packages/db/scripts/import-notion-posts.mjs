// One-time copy of the Notion database "Tradely Posts" into Neon's tradely_post table.
// Safe to run again: each row is upserted by its Post ID, and nothing in Notion changes.
//
//   NOTION_API_TOKEN=... DATABASE_URL=... node packages/db/scripts/import-notion-posts.mjs [--dry-run]
//
// Both values are read from apps/web/.env when they aren't set in the shell.
import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";

dotenv.config({ path: new URL("../../../apps/web/.env", import.meta.url) });

const SOURCE = "43491446-9b98-8129-8599-000b8aa70210";
const NOTION = "https://api.notion.com/v1";
const VERSION = "2026-03-11";
const dryRun = process.argv.includes("--dry-run");
const token = process.env.NOTION_API_TOKEN;
const databaseUrl = process.env.DATABASE_URL;
if (!token || (!databaseUrl && !dryRun)) {
	console.error("Set NOTION_API_TOKEN and DATABASE_URL (or pass --dry-run).");
	process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function notion(path, body) {
	for (let attempt = 0; ; attempt++) {
		const response = await fetch(`${NOTION}/${path}`, {
			method: body ? "POST" : "GET",
			headers: {
				Authorization: `Bearer ${token}`,
				"Notion-Version": VERSION,
				"Content-Type": "application/json",
			},
			body: body ? JSON.stringify(body) : undefined,
		});
		if (response.status === 429 && attempt < 5) {
			await sleep(Number(response.headers.get("retry-after") || 1) * 1000);
			continue;
		}
		if (!response.ok) {
			throw new Error(`Notion ${response.status}: ${await response.text()}`);
		}
		return response.json();
	}
}

const text = (property) =>
	(property?.rich_text ?? property?.title ?? [])
		.map((part) => part.plain_text)
		.join("");
const select = (property) => property?.select?.name ?? null;
const number = (property) =>
	typeof property?.number === "number" ? Math.round(property.number) : null;
const date = (property) => property?.date?.start ?? null;

function toRow(page) {
	const p = page.properties;
	const postId = text(p["Post ID"]).trim();
	if (!postId || !select(p.Source)) return null;
	const posted = date(p["Posted at"]);
	return {
		post_id: postId,
		source: select(p.Source),
		title: text(p.Title),
		post_url: p["Post URL"]?.url ?? null,
		topic: select(p.Topic),
		language: select(p.Language),
		posted_at: posted,
		ingested_at: date(p["Ingested at"]) ?? page.created_time,
		author: text(p.Author),
		author_handle: text(p["Author handle"]),
		avatar_url: p["Avatar URL"]?.url ?? null,
		text: text(p.Text),
		summary: text(p.Summary),
		comments_summary: text(p["Comments summary"]),
		tickers: (p.Tickers?.multi_select ?? []).map((option) => option.name),
		structure: select(p.Structure),
		bias: select(p.Bias),
		subreddit: text(p.Subreddit),
		likes: number(p.Likes),
		replies: number(p.Replies),
		reposts: number(p.Reposts),
		views: number(p.Views),
		metrics_captured_at: date(p["Metrics captured at"]),
		batch_date: date(p["Batch date"])?.slice(0, 10) ?? null,
		hidden: p.Hidden?.checkbox === true,
	};
}

const rows = new Map();
let cursor;
let pages = 0;
do {
	const page = await notion(`data_sources/${SOURCE}/query`, {
		page_size: 100,
		...(cursor ? { start_cursor: cursor } : {}),
	});
	for (const result of page.results) {
		if (result.in_trash || result.archived || result.is_archived) continue;
		const row = toRow(result);
		// The newest edit of a Post ID wins, as a collector's upsert would.
		if (row) rows.set(row.post_id, row);
	}
	pages += 1;
	cursor = page.has_more ? page.next_cursor : undefined;
	await sleep(350);
} while (cursor);

const bySource = {};
for (const row of rows.values())
	bySource[row.source] = (bySource[row.source] ?? 0) + 1;
console.log(
	`Read ${rows.size} posts from Notion in ${pages} pages:`,
	JSON.stringify(bySource),
);
if (dryRun) process.exit(0);

const sql = neon(databaseUrl);
const COLUMNS = Object.keys([...rows.values()][0] ?? {});
const all = [...rows.values()];
for (let start = 0; start < all.length; start += 100) {
	const chunk = all.slice(start, start + 100);
	// One parameterized statement per chunk; jsonb_populate_recordset types each column.
	await sql.query(
		`insert into tradely_post (${COLUMNS.join(", ")})
		 select ${COLUMNS.join(", ")} from jsonb_populate_recordset(null::tradely_post, $1::jsonb)
		 on conflict (post_id) do update set
		 ${COLUMNS.filter((column) => column !== "post_id")
				.map((column) => `${column} = excluded.${column}`)
				.join(", ")}, updated_at = now()`,
		[JSON.stringify(chunk)],
	);
	console.log(`Upserted ${Math.min(start + 100, all.length)} / ${all.length}`);
}
const counts = await sql.query(
	"select source, count(*)::int as n from tradely_post group by source order by source",
);
console.log("Neon now holds:", JSON.stringify(counts));
