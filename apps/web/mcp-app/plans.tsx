import { Button } from "@tradely/ui/components/button";
import { getPricingPage } from "@/content/pricing";
import { type CreditBalance, dollars, MCP_PLANS } from "@/domain/mcp-plans";
import type { Locale } from "@/i18n/messages";

const copy = {
	title: { en: "Tradely plans", zh: "Tradely 方案" },
	spent: {
		en: "This month’s free credits are used up",
		zh: "你本月的免费额度已用完",
	},
	left: {
		en: (left: string) => `${left} credits left`,
		zh: (left: string) => `剩余 ${left} 个额度`,
	},
	active: { en: "Your plan", zh: "你的方案" },
	open: { en: "Get Pro on Tradely", zh: "在 Tradely 购买 Pro 版" },
	manage: { en: "Manage your plan on Tradely", zh: "在 Tradely 管理方案" },
	or: { en: "or", zh: "或" },
	credit: {
		en: "One credit is one answered request for trader data. Lessons are free.",
		zh: "一个额度对应一次有结果的交易者数据请求。课程免费。",
	},
} as const;

/** The plans, shown in the conversation when someone asks or their credits run out. */
export function Plans({
	balance,
	locale,
	onOpen,
}: {
	balance: CreditBalance | null;
	locale: Locale;
	onOpen: () => void;
}) {
	const page = getPricingPage(locale);
	const pro = balance?.plan === "pro";
	const spent = balance && !pro && balance.remaining === 0;
	return (
		<main
			className="flex flex-col gap-4 p-4"
			lang={locale === "zh" ? "zh-Hans" : "en"}
		>
			<header className="flex flex-wrap items-baseline justify-between gap-2">
				<h1 className="font-semibold text-lg">
					{spent ? copy.spent[locale] : copy.title[locale]}
				</h1>
				{balance && !spent ? (
					<p className="text-muted-foreground text-sm tabular-nums">
						{copy.left[locale](balance.remaining.toLocaleString("en-US"))}
					</p>
				) : null}
			</header>
			<div className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
				<Plan
					name={page.free.name}
					price={page.free.price}
					note={page.free.unit}
					features={page.free.features}
					current={balance && !pro ? copy.active[locale] : null}
				/>
				<Plan
					name={page.pro.name}
					price={dollars(MCP_PLANS.prices.month.unitAmount)}
					note={`${page.pro.unitMonth} ${copy.or[locale]} ${dollars(MCP_PLANS.prices.year.unitAmount)} ${page.pro.unitYear}`}
					features={page.pro.features}
					current={pro ? copy.active[locale] : null}
				/>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-muted-foreground text-sm">{copy.credit[locale]}</p>
				<Button size="sm" onClick={onOpen}>
					{pro ? copy.manage[locale] : copy.open[locale]}
				</Button>
			</div>
		</main>
	);
}

function Plan({
	name,
	price,
	note,
	features,
	current,
}: {
	name: string;
	price: string;
	note: string;
	features: string[];
	current: string | null;
}) {
	return (
		<section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
			<h2 className="flex items-baseline justify-between gap-2 font-medium">
				{name}
				{current ? (
					<span className="text-muted-foreground text-xs">{current}</span>
				) : null}
			</h2>
			<p>
				<span className="font-semibold text-3xl tabular-nums">{price}</span>
				<span className="ms-1.5 text-muted-foreground text-sm">{note}</span>
			</p>
			<ul className="flex list-disc flex-col gap-1 ps-4 text-sm">
				{features.map((feature) => (
					<li key={feature}>{feature}</li>
				))}
			</ul>
		</section>
	);
}
