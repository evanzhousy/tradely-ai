// Fills the throwaway database with the posts that www.tradely.ai already shows publicly.
// Reads public endpoints only, and refuses any database that is not on this machine.
import { createRequire } from "node:module";

const require = createRequire(process.env.TRADELY_SCRATCH_PG);
const { Client } = require("pg");
const address = process.env.TRADELY_SCRATCH_URL;
if (new URL(address).hostname !== "127.0.0.1") {
	throw new Error("seed.mjs only writes to a database on this machine");
}

const TOPICS = {
	fundamentals: "Fundamentals",
	technicals: "Technicals",
	options_flow: "Options Flow",
};
const FEEDS = [
	["X", "options-traders"],
	["Reddit", "reddit-options"],
	["YouTube", "youtube-options"],
];

const client = new Client({ connectionString: address });
await client.connect();
for (const [source, path] of FEEDS) {
	const response = await fetch(`https://www.tradely.ai/api/${path}`);
	const type = response.headers.get("content-type") ?? "";
	if (!response.ok || !type.includes("json")) {
		throw new Error(`${path} answered ${response.status} ${type}`);
	}
	const { posts } = await response.json();
	for (const post of posts) {
		const row = {
			post_id: `${source.toLowerCase()}:${post.id}`,
			source,
			title: post.title ?? "",
			post_url: post.url,
			topic: TOPICS[post.topic] ?? null,
			language: post.language ?? null,
			posted_at: post.postedAt,
			author: post.channel ?? post.author ?? post.handle ?? "",
			author_handle: post.channelId ?? post.handle ?? post.author ?? "",
			text: post.text ?? "",
			summary: post.summary ?? "",
			tickers: post.tickers ?? [],
			structure: post.structure || null,
			bias: post.bias || null,
			subreddit: post.subreddit ?? "",
			likes: post.likes ?? post.score ?? null,
			replies: post.comments ?? null,
			reposts: post.reposts ?? null,
			views: post.views ?? null,
			metrics_captured_at: post.metricsCapturedAt ?? null,
			batch_date: post.digestDate ?? post.postedAt.slice(0, 10),
		};
		const columns = Object.keys(row);
		const places = columns.map((_, index) => `$${index + 1}`);
		await client.query(
			`insert into tradely_post (${columns.join(", ")})
			 values (${places.join(", ")})
			 on conflict (post_id) do nothing`,
			Object.values(row),
		);
	}
	console.log(`${source}: ${posts.length} public posts`);
}
await client.end();
