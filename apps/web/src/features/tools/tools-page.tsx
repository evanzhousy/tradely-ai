import { Button, buttonVariants } from "@tradely/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@tradely/ui/components/empty";
import { Field, FieldLabel } from "@tradely/ui/components/field";
import { SearchField } from "@tradely/ui/components/search-field";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@tradely/ui/components/toggle-group";
import {
	CheckIcon,
	CodeXmlIcon,
	GiftIcon,
	LayersIcon,
	LayoutGridIcon,
	PlugZapIcon,
	PlusIcon,
} from "lucide-react";
import { useDeferredValue, useId, useState } from "react";
import { AppLink } from "@/components/app-link";
import { BrandOwl } from "@/components/brand-owl";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import {
	TOOL_CATEGORIES,
	TOOL_SUPPORT_LABELS,
	TOOL_TIMING,
	type ToolCategory,
	type ToolListing,
	type ToolSupport,
	toolCategoryIds,
} from "@/domain/tools";
import { CATEGORY_ICONS, ToolIcon } from "./tool-icon";
import { RelationNote } from "./tool-page";

const FILTERS = {
	options: {
		label: "Covers options",
		Icon: LayersIcon,
		test: (tool: ToolListing) => tool.options === "yes",
	},
	mcp: {
		label: "Has an MCP server",
		Icon: PlugZapIcon,
		test: (tool: ToolListing) => tool.mcp === "yes",
	},
	api: {
		label: "Has an API",
		Icon: CodeXmlIcon,
		test: (tool: ToolListing) => tool.api === "yes",
	},
	free: {
		label: "Free plan",
		Icon: GiftIcon,
		test: (tool: ToolListing) => tool.freePlan,
	},
} as const;
type Filter = keyof typeof FILTERS;
const filterIds = Object.keys(FILTERS) as Filter[];

function Support({ value }: { value: ToolSupport }) {
	return value === "yes" ? (
		<span className="inline-flex items-center gap-1 font-medium">
			<CheckIcon aria-hidden="true" size={15} />
			Yes
		</span>
	) : (
		<span className="text-muted-foreground">{TOOL_SUPPORT_LABELS[value]}</span>
	);
}

const COLUMNS = ["Options", "Data", "MCP", "API", "Price"];

function ToolRow({ tool }: { tool: ToolListing }) {
	const facts = [
		<Support key="options" value={tool.options} />,
		TOOL_TIMING[tool.timing],
		<Support key="mcp" value={tool.mcp} />,
		<Support key="api" value={tool.api} />,
		tool.price,
	];
	return (
		<li className="tools-row">
			<div className="flex min-w-0 gap-3.5">
				<ToolIcon slug={tool.slug} />
				<div className="flex min-w-0 flex-col gap-1">
					<h2 className="font-semibold text-base">
						<AppLink
							to="/tools/$slug"
							params={{ slug: tool.slug }}
							className="plain-link underline-offset-4 hover:underline"
						>
							{tool.name}
						</AppLink>
					</h2>
					<p className="text-muted-foreground text-sm leading-6">
						{tool.summary}
					</p>
					<RelationNote
						relation={tool.relation}
						className="text-muted-foreground text-xs"
					/>
				</div>
			</div>
			<dl className="tools-facts">
				{COLUMNS.map((column, index) => (
					<div key={column}>
						<dt>{column}</dt>
						<dd>{facts[index]}</dd>
					</div>
				))}
			</dl>
		</li>
	);
}

export function ToolsPage({
	tools,
	category,
}: {
	tools: readonly ToolListing[];
	category?: ToolCategory;
}) {
	const searchId = useId();
	const [query, setQuery] = useState("");
	const [filters, setFilters] = useState<Filter[]>([]);
	const words = useDeferredValue(query).toLowerCase().split(/\s+/);
	const inCategory = tools.filter(
		(tool) => !category || tool.category === category,
	);
	const shown = inCategory.filter((tool) => {
		const text =
			`${tool.name} ${tool.summary} ${TOOL_CATEGORIES[tool.category].name}`.toLowerCase();
		return (
			words.every((word) => text.includes(word)) &&
			filters.every((filter) => FILTERS[filter].test(tool))
		);
	});
	const clear = () => {
		setQuery("");
		setFilters([]);
	};
	return (
		<main lang="en" className="page-shell">
			<EnglishOnlyNote />
			<PageIntro
				className="tools-intro"
				aside={<BrandOwl pose="curious" size={160} className="mx-auto" />}
				eyebrow="Tools directory"
				title={
					category
						? TOOL_CATEGORIES[category].title
						: "AI and data tools for US stocks and options"
				}
				description={
					category
						? TOOL_CATEGORIES[category].description
						: "See which tools cover options, which connect to an AI assistant, how fresh the data is and what they cost, before you sign up."
				}
			>
				<AppLink
					to="/tools/submit"
					className={buttonVariants({ variant: "outline" })}
				>
					<PlusIcon data-icon="inline-start" aria-hidden="true" />
					Submit a tool
				</AppLink>
			</PageIntro>
			<section aria-label="Tools" className="flex flex-col gap-6">
				<nav aria-label="Tool categories" className="tools-categories">
					<AppLink to="/tools" activeOptions={{ exact: true }}>
						<LayoutGridIcon aria-hidden="true" size={16} />
						All tools
					</AppLink>
					{toolCategoryIds.map((id) => {
						const Icon = CATEGORY_ICONS[id];
						return (
							<AppLink
								key={id}
								to="/tools/category/$category"
								params={{ category: id }}
							>
								<Icon aria-hidden="true" size={16} />
								{TOOL_CATEGORIES[id].name}
							</AppLink>
						);
					})}
				</nav>
				<div className="flex flex-wrap items-end gap-4">
					<Field className="w-full sm:w-72">
						<FieldLabel htmlFor={searchId}>Find a tool</FieldLabel>
						<SearchField.Root
							value={query}
							onChange={setQuery}
							aria-label="Find a tool"
							className="w-full"
						>
							<SearchField.Group>
								<SearchField.SearchIcon aria-hidden="true" />
								<SearchField.Input
									id={searchId}
									placeholder="Name or topic, such as gamma"
								/>
								<SearchField.ClearButton aria-label="Clear search" />
							</SearchField.Group>
						</SearchField.Root>
					</Field>
					<ToggleGroup
						multiple
						isDetached
						aria-label="Show only tools that match"
						className="flex-wrap justify-start gap-2"
						value={filters}
						onValueChange={(values) =>
							setFilters(filterIds.filter((id) => values.includes(id)))
						}
					>
						{filterIds.map((id) => {
							const { Icon, label } = FILTERS[id];
							return (
								<ToggleGroupItem key={id} value={id}>
									<Icon aria-hidden="true" size={15} />
									{label}
								</ToggleGroupItem>
							);
						})}
					</ToggleGroup>
				</div>
				<p className="text-muted-foreground text-sm">
					<span role="status">
						{shown.length === inCategory.length
							? `${shown.length} tools`
							: `${shown.length} of ${inCategory.length} tools`}
					</span>
					, in name order. Payment never changes the order. A listing is not a
					recommendation, and Tradely has not tested every tool.
				</p>
				{shown.length ? (
					<div className="tools-list">
						<div aria-hidden="true" className="tools-head">
							<span>Tool</span>
							<div className="tools-facts">
								{COLUMNS.map((column) => (
									<span key={column}>{column}</span>
								))}
							</div>
						</div>
						<ul>
							{shown.map((tool) => (
								<ToolRow key={tool.slug} tool={tool} />
							))}
						</ul>
					</div>
				) : (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No tools match</EmptyTitle>
							<EmptyDescription>
								Try a shorter search or fewer filters. If a tool is missing, you
								can submit it.
							</EmptyDescription>
						</EmptyHeader>
						<EmptyContent>
							<Button variant="outline" onClick={clear}>
								Clear search and filters
							</Button>
						</EmptyContent>
					</Empty>
				)}
			</section>
		</main>
	);
}
