import { Breadcrumb, BreadcrumbItem } from "@tradely/ui/components/breadcrumb";
import { buttonVariants } from "@tradely/ui/components/button";
import {
	ClockIcon,
	CodeXmlIcon,
	ExternalLinkIcon,
	GiftIcon,
	LayersIcon,
	type LucideIcon,
	PlugZapIcon,
	TagIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useAnalytics } from "@/analytics/context";
import { AppLink } from "@/components/app-link";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { formatPostDate } from "@/content/blog";
import { TOOL_CATEGORIES, type Tool } from "@/domain/tools";
import { SupportTag, TimingTag } from "./fact-tag";
import { ToolIcon } from "./tool-icon";

export function RelationNote({
	relation,
	className,
}: {
	relation: Tool["relation"];
	className?: string;
}) {
	if (!relation) return null;
	return (
		<p className={className}>
			{relation === "own"
				? "Tradely makes this tool and this directory."
				: "Tradely works with this company."}
		</p>
	);
}

/** Links Tradely did not choose itself don't pass on its search standing. */
function linkRel(tool: Tool): string {
	if (!tool.submittedBy) return "noopener noreferrer";
	return tool.paidReview
		? "sponsored nofollow noopener noreferrer"
		: "nofollow noopener noreferrer";
}

export function ToolPage({
	tool,
	related,
}: {
	tool: Tool;
	related: readonly { slug: string; name: string; summary: string }[];
}) {
	const { capture } = useAnalytics();
	const category = TOOL_CATEGORIES[tool.category];
	const facts: [LucideIcon, string, ReactNode][] = [
		[
			LayersIcon,
			"Covers options",
			<SupportTag key="tag" value={tool.options} />,
		],
		[ClockIcon, "Data timing", <TimingTag key="tag" value={tool.timing} />],
		[PlugZapIcon, "MCP server", <SupportTag key="tag" value={tool.mcp} />],
		[CodeXmlIcon, "API", <SupportTag key="tag" value={tool.api} />],
		[
			GiftIcon,
			"Free plan",
			<SupportTag key="tag" value={tool.freePlan ? "yes" : "no"} />,
		],
		[TagIcon, "Price", tool.price],
	];
	return (
		<main lang="en" className="page-shell">
			<EnglishOnlyNote />
			<Breadcrumb aria-label="Breadcrumb">
				<BreadcrumbItem href="/">Home</BreadcrumbItem>
				<BreadcrumbItem href="/tools">Tools</BreadcrumbItem>
				<BreadcrumbItem href={`/tools/category/${tool.category}`}>
					{category.name}
				</BreadcrumbItem>
				<BreadcrumbItem>{tool.name}</BreadcrumbItem>
			</Breadcrumb>
			<PageIntro
				eyebrow={category.name}
				title={
					<span className="flex flex-wrap items-center gap-x-5 gap-y-3">
						<ToolIcon slug={tool.slug} size={72} />
						{tool.name}
					</span>
				}
				description={tool.detail}
			>
				<a
					href={tool.url}
					target="_blank"
					rel={linkRel(tool)}
					className={buttonVariants({ size: "lg" })}
					onClick={() =>
						capture("tool_link_opened", {
							tool: tool.slug,
							category: tool.category,
						})
					}
				>
					Visit {tool.name}
					<ExternalLinkIcon
						data-icon="inline-end"
						aria-hidden="true"
						size={15}
					/>
					<span className="sr-only"> (opens in a new tab)</span>
				</a>
				<RelationNote
					relation={tool.relation}
					className="text-muted-foreground text-sm"
				/>
			</PageIntro>
			<section
				aria-labelledby="tool-facts"
				className="flex max-w-3xl flex-col gap-4"
			>
				<h2 id="tool-facts" className="font-semibold text-2xl text-display">
					Data, access and price
				</h2>
				<dl className="divide-y divide-border border-border border-y">
					{facts.map(([Icon, label, value]) => (
						<div
							key={label}
							className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3"
						>
							<dt className="flex items-center gap-2.5 text-muted-foreground">
								<Icon aria-hidden="true" size={17} className="shrink-0" />
								{label}
							</dt>
							<dd className="font-medium">{value}</dd>
						</div>
					))}
				</dl>
				{tool.note ? <p className="leading-7">{tool.note}</p> : null}
				<p className="text-muted-foreground text-sm leading-6">
					Checked{" "}
					<time dateTime={tool.checked}>{formatPostDate(tool.checked)}</time>{" "}
					against public information from {tool.name}. Prices and features
					change, so confirm them on its own site. This listing is not a
					recommendation or investment advice.
				</p>
				{tool.submittedBy ? (
					<p className="text-muted-foreground text-sm leading-6">
						{tool.submittedBy === "maker"
							? "Submitted by the people who make it."
							: "Submitted by a Tradely reader."}
						{tool.paidReview
							? " The sender paid for a faster review. Payment does not affect approval or order."
							: null}
					</p>
				) : null}
			</section>
			{related.length ? (
				<section
					aria-labelledby="related-tools"
					className="flex max-w-3xl flex-col gap-4"
				>
					<h2
						id="related-tools"
						className="font-semibold text-2xl text-display"
					>
						More in {category.name}
					</h2>
					<ul className="divide-y divide-border border-border border-y">
						{related.map((item) => (
							<li key={item.slug} className="flex items-start gap-3 py-3">
								<ToolIcon slug={item.slug} size={32} className="mt-0.5" />
								<div className="flex min-w-0 flex-col gap-1">
									<AppLink
										to="/tools/$slug"
										params={{ slug: item.slug }}
										className="plain-link w-fit font-medium underline-offset-4 hover:underline"
									>
										{item.name}
									</AppLink>
									<p className="text-muted-foreground text-sm">
										{item.summary}
									</p>
								</div>
							</li>
						))}
					</ul>
				</section>
			) : null}
		</main>
	);
}
