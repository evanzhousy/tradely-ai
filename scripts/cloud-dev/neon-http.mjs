// Lets the site's Neon HTTP driver talk to the throwaway local Postgres that start.sh creates.
// Loaded with `node --import`, for local checks only. It answers one address, api.tradely.test, and
// passes every other request through untouched. That name never resolves, so without this file the
// site's queries fail instead of reaching a real database.
import { createRequire } from "node:module";

const require = createRequire(process.env.TRADELY_SCRATCH_PG);
const { Pool } = require("pg");
const pool = new Pool({
	connectionString: process.env.TRADELY_SCRATCH_URL,
	max: 5,
	allowExitOnIdle: true,
});
// Neon answers with Postgres's own text for every value; its client does the parsing.
const types = { getTypeParser: () => (value) => value };

async function run(client, { query, params }) {
	const result = await client.query({
		text: query,
		values: params ?? [],
		rowMode: "array",
		types,
	});
	return {
		command: result.command,
		rowCount: result.rowCount,
		fields: result.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID })),
		rows: result.rows,
		rowAsArray: true,
	};
}

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
	const url = new URL(input instanceof Request ? input.url : String(input));
	if (url.hostname !== "api.tradely.test") return realFetch(input, init);
	const body = JSON.parse(init.body);
	const client = await pool.connect();
	try {
		if (!body.queries) return Response.json(await run(client, body));
		await client.query("begin");
		const results = [];
		for (const query of body.queries) results.push(await run(client, query));
		await client.query("commit");
		return Response.json({ results });
	} catch (error) {
		await client.query("rollback").catch(() => {});
		return Response.json(
			{ message: error.message, code: error.code },
			{ status: 400 },
		);
	} finally {
		client.release();
	}
};
