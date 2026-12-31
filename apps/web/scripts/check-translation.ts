/**
 * Checks what the site does with each kind of answer from the translation model. Run from `apps/web`:
 *
 *   pnpm check-translation
 *
 * It answers the AI Gateway's requests itself, so it needs no key, sends nothing and costs nothing.
 * It can't tell how well the model translates, only which answers are shown, asked for again or
 * dropped. Fails (exit 1) on the first difference it finds in each case.
 */
import type { Locale } from "../src/i18n/messages";

process.env.AI_GATEWAY_API_KEY = "not-a-key";

type Answer = { text: string; reason?: "stop" | "length" | "content-filter" };
type Case = {
	name: string;
	source: string;
	locale: Locale;
	/** The language the post is saved with. */
	language?: string;
	/** The model's answers in order. The case fails unless exactly these are asked for. */
	answers: Answer[];
	shows: string;
	/** Words the second request must carry. */
	correction?: RegExp;
};

const UNCHANGED = /gave this post back unchanged/;
const NOT_TRANSLATED = /An earlier answer was not a translation/;
const LINK = "https://t.co/Ab1Cd2Ef3G";

const post = "$NVDA dealers are short gamma below 180. Calls look cheap.";
const zh = "$NVDA 低于 180 时做市商做空 gamma。看涨期权看起来便宜。";

const ZH_POST =
	"$NVDA 今年回调不少，但隐含波动率仍然偏高，卖出看跌期权的权利金还不错。";
const ZH_POST_EN =
	"$NVDA has pulled back a lot this year, but implied volatility is still high, so put premium is decent.";
const DE_POST =
	"Der letzte Handelstag des Jahres steht an und der $QQQ hat unter seiner wichtigen Durchschnittslinie geschlossen, deshalb bleiben viele Händler vorsichtig";
const DE_POST_EN =
	"The last trading day of the year is here and $QQQ closed below its key average, so many traders stay cautious";
const EN_POST =
	"The last trading day of the year is here and dealers are short gamma below the key average, so many traders stay cautious";
const NAMES = "NVIDIA – Novo Nordisk – Broadcom";

const CASES: Case[] = [
	{
		name: "a good first answer is shown and not asked for again",
		source: post,
		locale: "zh",
		answers: [{ text: zh }],
		shows: zh,
	},
	{
		name: "an unchanged post is asked for once more",
		source: post,
		locale: "zh",
		answers: [{ text: post }, { text: zh }],
		shows: zh,
		correction: UNCHANGED,
	},
	{
		name: "a Chinese post that mixes in English terms is asked for once more",
		source: "SPX 关键位：7300，负 GEX 区可能放大波动",
		locale: "en",
		answers: [
			{ text: "SPX 关键位：7300，负 GEX 区可能放大波动\n" },
			{
				text: "SPX key level: 7300; the negative GEX zone may amplify swings",
			},
		],
		shows: "SPX key level: 7300; the negative GEX zone may amplify swings",
		correction: UNCHANGED,
	},
	...["GOOGL", "AAPL AMD NVDA", "NVIDIA – Novo Nordisk – Broadcom"].map(
		(source): Case => ({
			name: `"${source}" stays as written`,
			source,
			locale: "zh",
			answers: [{ text: source }, { text: source }],
			shows: "",
			correction: /tickers, names of companies/,
		}),
	),
	{
		name: "an answer to a title that is a question is asked for once more",
		source: "Should I buy Nvidia now or wait till Monday?",
		locale: "zh",
		answers: [
			{ text: "I can only translate posts, so I can't answer this question." },
			{ text: "我现在该买英伟达，还是等到周一？" },
		],
		shows: "我现在该买英伟达，还是等到周一？",
		correction: NOT_TRANSLATED,
	},
	{
		name: "a note around a translation twice is not shown",
		source: "Is it over",
		locale: "zh",
		answers: [
			{ text: "以下是译文：\n\n结束了吗" },
			{ text: "Here is the translation:\n\n结束了吗" },
		],
		shows: "",
		correction: NOT_TRANSLATED,
	},
	{
		name: "a post reworded in its own script is not shown",
		source: "今晚 $ANT 多空对决，你站哪一边？",
		locale: "en",
		answers: [
			{ text: "今晚 $ANT 多空决战，你站哪边？" },
			{ text: "今晚 $ANT 多空决战，你选哪边？" },
		],
		shows: "",
		correction: NOT_TRANSLATED,
	},
	{
		name: "a Spanish post reworded in Spanish is asked for once more",
		source:
			"Los 7.400 siguen siendo la primera barrera y la volatilidad se comprime antes del dato de empleo mientras los creadores de mercado reducen cobertura",
		locale: "en",
		answers: [
			{
				text: "Los 7.400 siguen siendo la primera barrera y la volatilidad se comprime antes del dato de empleo mientras los creadores de mercado bajan cobertura",
			},
			{
				text: "7,400 is still the first barrier and volatility is compressing before the jobs report while market makers cut hedges",
			},
		],
		shows:
			"7,400 is still the first barrier and volatility is compressing before the jobs report while market makers cut hedges",
		correction: NOT_TRANSLATED,
	},
	{
		name: "English that says one thing translates into another is shown",
		source: "短期订单增速放缓，会影响四季度收入",
		locale: "en",
		answers: [
			{ text: "Slower short-term orders translate into weaker Q4 revenue" },
		],
		shows: "Slower short-term orders translate into weaker Q4 revenue",
	},
	{
		name: "a post that is itself about translation is shown",
		source: "Claude's translation of the 10-Q beats Google's",
		locale: "zh",
		answers: [{ text: "Claude 对 10-Q 的翻译胜过谷歌" }],
		shows: "Claude 对 10-Q 的翻译胜过谷歌",
	},
	{
		name: "a full stop after a link isn't part of it",
		source: `Read this: ${LINK}.`,
		locale: "zh",
		answers: [{ text: `阅读：${LINK}。` }],
		shows: `阅读：${LINK}。`,
	},
	{
		name: "an emoji after a link isn't part of it",
		source: `New video ${LINK}🔥 out now`,
		locale: "zh",
		answers: [{ text: `新视频 ${LINK} 🔥 现已发布` }],
		shows: `新视频 ${LINK} 🔥 现已发布`,
	},
	{
		name: "a comma and a colon after a link aren't part of it",
		source: `First ${LINK}, then ${LINK}x: done`,
		locale: "zh",
		answers: [{ text: `先看 ${LINK}，再看 ${LINK}x：完成` }],
		shows: `先看 ${LINK}，再看 ${LINK}x：完成`,
	},
	{
		name: "a link's own query stays part of it",
		source: "See https://example.com/a?b=1&c=2 now",
		locale: "zh",
		answers: [
			{ text: "现在看 https://example.com/a" },
			{ text: "现在看 https://example.com/a?b=1&c=2" },
		],
		shows: "现在看 https://example.com/a?b=1&c=2",
		correction: /https:\/\/example\.com\/a\?b=1&c=2/,
	},
	{
		name: "a link lost twice is not shown",
		source: `Calls are cheap ${LINK}`,
		locale: "zh",
		answers: [{ text: "看涨期权便宜" }, { text: "看涨期权很便宜" }],
		shows: "",
		correction: new RegExp(LINK),
	},
	{
		name: "a ticker lost once is asked for again",
		source: "$SPX holds its level",
		locale: "zh",
		answers: [{ text: "标普500守住点位" }, { text: "$SPX 守住点位" }],
		shows: "$SPX 守住点位",
		correction: /\$SPX/,
	},
	{
		name: "a ticker without its $ still counts",
		source: "$SPX holds its level",
		locale: "zh",
		answers: [{ text: "SPX 守住点位" }],
		shows: "SPX 守住点位",
	},
	{
		name: "a declined answer is dropped and not asked for again",
		source: post,
		locale: "zh",
		answers: [{ text: "部分", reason: "content-filter" }],
		shows: "",
	},
	{
		name: "a cut-off answer is dropped and not asked for again",
		source: post,
		locale: "zh",
		answers: [{ text: "部分", reason: "length" }],
		shows: "",
	},
	{
		name: "an empty answer is dropped and not asked for again",
		source: "Calls look cheap",
		locale: "zh",
		answers: [{ text: "" }],
		shows: "",
	},
	...[2, 3].map(
		(times): Case => ({
			name: `a Chinese post given back unchanged ${times} times is still translated`,
			source: ZH_POST,
			locale: "en",
			language: "zh",
			answers: [...Array(times).fill({ text: ZH_POST }), { text: ZH_POST_EN }],
			shows: ZH_POST_EN,
			correction: UNCHANGED,
		}),
	),
	{
		name: "a Chinese post given back unchanged four times stops there",
		source: ZH_POST,
		locale: "en",
		language: "zh",
		answers: Array(4).fill({ text: ZH_POST }),
		shows: "",
	},
	{
		name: "a German post given back unchanged twice is still translated",
		source: DE_POST,
		locale: "en",
		language: "de",
		answers: [{ text: DE_POST }, { text: DE_POST }, { text: DE_POST_EN }],
		shows: DE_POST_EN,
		correction: UNCHANGED,
	},
	{
		name: "an English post saved without a known language stops after two tries",
		source: EN_POST,
		locale: "en",
		language: "other",
		answers: Array(2).fill({ text: EN_POST }),
		shows: "",
	},
	{
		name: "a German post of only names stops after two tries",
		source: NAMES,
		locale: "en",
		language: "de",
		answers: Array(2).fill({ text: NAMES }),
		shows: "",
	},
];

let requests: string[] = [];
let queue: Answer[] = [];
globalThis.fetch = async (input, init) => {
	const url = input instanceof Request ? input.url : String(input);
	if (!url.startsWith("https://ai-gateway.vercel.sh/")) {
		throw new Error(`Unexpected request to ${url}`);
	}
	requests.push(String(init?.body));
	const answer = queue.shift() ?? { text: "one answer too many" };
	return Response.json({
		content: [{ type: "text", text: answer.text }],
		finishReason: { unified: answer.reason ?? "stop", raw: "test" },
		usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
		warnings: [],
	});
};
// The module logs why an answer was dropped; here only the result matters.
console.info = () => undefined;

const { translatePost } = await import("../src/server/translate-post.server");

let failed = 0;
for (const {
	name,
	source,
	locale,
	language,
	answers,
	shows,
	correction,
} of CASES) {
	requests = [];
	queue = [...answers];
	const { text } = await translatePost(
		source,
		locale,
		new AbortController().signal,
		language,
	);
	const problem =
		requests.length !== answers.length
			? `asked ${requests.length} times, not ${answers.length}`
			: text !== shows
				? `shows "${text}", not "${shows}"`
				: correction && !correction.test(requests[1] ?? "")
					? "the second request doesn't say what was wrong"
					: correction?.test(requests[0] ?? "") && correction === UNCHANGED
						? "the first request already carries the correction"
						: null;
	if (problem) {
		failed += 1;
		console.error(`FAIL ${name}: ${problem}`);
	} else {
		console.log(`ok   ${name}`);
	}
}
console.log(`${CASES.length - failed} of ${CASES.length} passed`);
if (failed > 0) process.exit(1);
