import type { BlogPost } from "@/content/blog";
import type { Guide } from "@/content/guides";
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

export function optionsTradersStructuredData(
	profiles: readonly { name: string; url: string }[],
) {
	const url = canonicalUrl("/options-traders");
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
							name: "Traders to follow",
							item: url,
						},
					],
				},
				{
					"@type": "ItemList",
					name: "Options traders to follow on X, ranked by their most-viewed post this window",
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

/** The trader page's list: the traders its first screen shows, under the X page in the breadcrumbs. */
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
							name: "Traders to follow",
							item: canonicalUrl("/options-traders"),
						},
						{
							"@type": "ListItem",
							position: 3,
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

export function organizationStructuredData() {
	return {
		type: "application/ld+json",
		children: serializeJsonLd({
			"@context": "https://schema.org",
			...organization,
		}),
	};
}
