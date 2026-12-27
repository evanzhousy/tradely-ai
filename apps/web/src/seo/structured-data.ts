import type { BlogPost } from "@/content/blog";
import type { Guide } from "@/content/guides";
import type { Tool, ToolCategory, ToolListing } from "@/domain/tools";
import { TOOL_CATEGORIES } from "@/domain/tools";
import { guideShareCards } from "./share-cards";
import { canonicalUrl, SITE_NAME, SITE_ORIGIN, serializeJsonLd } from "./site";

const organization = {
	"@type": "Organization",
	"@id": `${SITE_ORIGIN}/#organization`,
	name: SITE_NAME,
	url: `${SITE_ORIGIN}/`,
	logo: canonicalUrl("/brand/tradely-mark.png"),
};

export function guideStructuredData(guide: Guide) {
	const url = canonicalUrl(`/guides/${guide.slug}`);
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				{
					"@type": "Article",
					headline: guide.title,
					description: guide.description,
					inLanguage: "en",
					dateModified: guide.updated,
					...(guideShareCards.has(guide.slug)
						? {
								image: canonicalUrl(`/brand/share/guides/${guide.slug}.png`),
							}
						: {}),
					mainEntityOfPage: url,
					author: { "@id": organization["@id"] },
					publisher: { "@id": organization["@id"] },
				},
				{
					"@type": "BreadcrumbList",
					itemListElement: [
						{
							"@type": "ListItem",
							position: 1,
							name: "Home",
							item: `${SITE_ORIGIN}/`,
						},
						{
							"@type": "ListItem",
							position: 2,
							name: "Guides",
							item: canonicalUrl("/guides"),
						},
						{ "@type": "ListItem", position: 3, name: guide.title, item: url },
					],
				},
			],
		}),
	};
}

export function blogPostStructuredData(post: BlogPost) {
	const url = canonicalUrl(`/blog/${post.slug}`);
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				{
					"@type": "BlogPosting",
					headline: post.title,
					description: post.description,
					inLanguage: "en",
					datePublished: post.published,
					dateModified: post.updated ?? post.published,
					image: canonicalUrl(post.image.src),
					mainEntityOfPage: url,
					author: { "@id": organization["@id"] },
					publisher: { "@id": organization["@id"] },
				},
				{
					"@type": "BreadcrumbList",
					itemListElement: [
						{
							"@type": "ListItem",
							position: 1,
							name: "Home",
							item: `${SITE_ORIGIN}/`,
						},
						{
							"@type": "ListItem",
							position: 2,
							name: "Blog",
							item: canonicalUrl("/blog"),
						},
						{ "@type": "ListItem", position: 3, name: post.title, item: url },
					],
				},
			],
		}),
	};
}

/** The home page's list: the people its first screen shows who have a page to link to. */
export function homeStructuredData(
	people: readonly { name: string; url: string }[],
) {
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@type": "ItemList",
			name: "Active options traders on X, YouTube and Reddit in the last 7 days",
			url: `${SITE_ORIGIN}/`,
			numberOfItems: people.length,
			itemListElement: people.map((person, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: person.name,
				url: person.url,
			})),
		}),
	};
}

/** `posts` are the posts a first visit shows, in their order: the newest in the reader's language. */
export function optionsTradersStructuredData(
	posts: readonly { name: string; url: string }[],
) {
	const url = canonicalUrl("/options-traders/x");
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				{
					"@type": "BreadcrumbList",
					itemListElement: [
						{
							"@type": "ListItem",
							position: 1,
							name: "Home",
							item: `${SITE_ORIGIN}/`,
						},
						{
							"@type": "ListItem",
							position: 2,
							name: "Posts on X",
							item: url,
						},
					],
				},
				{
					"@type": "ItemList",
					name: "The latest X posts by options traders",
					url,
					numberOfItems: posts.length,
					itemListElement: posts.map((post, index) => ({
						"@type": "ListItem",
						position: index + 1,
						name: post.name,
						url: post.url,
					})),
				},
			],
		}),
	};
}

/** The trader page's list: the traders its first screen shows, under the home page in the breadcrumbs. */
export function traderListStructuredData(
	profiles: readonly { name: string; url: string }[],
	minPosts: number,
) {
	const url = canonicalUrl("/options-traders/traders");
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				{
					"@type": "BreadcrumbList",
					itemListElement: [
						{
							"@type": "ListItem",
							position: 1,
							name: "Home",
							item: `${SITE_ORIGIN}/`,
						},
						{
							"@type": "ListItem",
							position: 2,
							name: "Options traders on X",
							item: url,
						},
					],
				},
				{
					"@type": "ItemList",
					name: `Options traders with at least ${minPosts} options posts on X in the last 21 days, ranked by their most-viewed one`,
					url,
					numberOfItems: profiles.length,
					itemListElement: profiles.map((profile, index) => ({
						"@type": "ListItem",
						position: index + 1,
						name: profile.name,
						url: profile.url,
					})),
				},
			],
		}),
	};
}

const breadcrumbs = (items: readonly { name: string; path: string }[]) => ({
	"@type": "BreadcrumbList",
	itemListElement: items.map((item, index) => ({
		"@type": "ListItem",
		position: index + 1,
		name: item.name,
		item: canonicalUrl(item.path),
	})),
});
const toolsTrail = [
	{ name: "Home", path: "/" },
	{ name: "Tools", path: "/tools" },
];

export function toolListStructuredData(
	tools: readonly ToolListing[],
	category?: ToolCategory,
) {
	const path = category ? `/tools/category/${category}` : "/tools";
	const name = category
		? TOOL_CATEGORIES[category].title
		: "AI, data and research tools for US stocks and options";
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				breadcrumbs(category ? [...toolsTrail, { name, path }] : toolsTrail),
				{
					"@type": "ItemList",
					name,
					url: canonicalUrl(path),
					numberOfItems: tools.length,
					itemListElement: tools.map((tool, index) => ({
						"@type": "ListItem",
						position: index + 1,
						name: tool.name,
						url: canonicalUrl(`/tools/${tool.slug}`),
					})),
				},
			],
		}),
	};
}

/** No rating or offer: Tradely has not tested the tool, and prices are written as text. */
export function toolStructuredData(tool: Tool) {
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			"@graph": [
				organization,
				breadcrumbs([
					...toolsTrail,
					{
						name: TOOL_CATEGORIES[tool.category].name,
						path: `/tools/category/${tool.category}`,
					},
					{ name: tool.name, path: `/tools/${tool.slug}` },
				]),
				{
					"@type": "WebPage",
					name: tool.name,
					description: tool.summary,
					url: canonicalUrl(`/tools/${tool.slug}`),
					dateModified: tool.checked,
					about: {
						"@type": "SoftwareApplication",
						name: tool.name,
						url: tool.url,
						applicationCategory: "FinanceApplication",
					},
				},
			],
		}),
	};
}

export function organizationStructuredData() {
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			...organization,
		}),
	};
}
