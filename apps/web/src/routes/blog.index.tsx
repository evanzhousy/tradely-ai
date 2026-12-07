import { createFileRoute } from "@tanstack/react-router";
import { BentoCard, BentoGrid } from "@tradely/ui/components/bento-grid";
import { ArrowUpRightIcon } from "lucide-react";
import { AppLink } from "@/components/app-link";
import { BrandOwl } from "@/components/brand-owl";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { PageIntro } from "@/components/page-intro";
import { blogPosts, formatPostDate } from "@/content/blog";
import { pageHead } from "@/seo/pages";

export const Route = createFileRoute("/blog/")({
	head: ({ matches }) => pageHead("/blog", matches),
	component: BlogPage,
});

function BlogPage() {
	return (
		<main lang="en" className="page-shell">
			<EnglishOnlyNote />
			<PageIntro
				eyebrow="Tradely blog"
				aside={<BrandOwl pose="welcome" size={160} className="mx-auto" />}
				title="News and notes from Tradely"
				description="New ways to learn with Tradely, and the thinking behind them. For smaller updates, read the changelog."
			>
				<AppLink
					to="/changelog"
					className="w-fit text-sm underline underline-offset-4"
				>
					Read the changelog
				</AppLink>
			</PageIntro>
			<BentoGrid lang="en" aria-label="Posts">
				{blogPosts.map((post) => (
					<BentoCard
						key={post.slug}
						visual={
							<img
								src={post.image.src}
								alt=""
								width={1200}
								height={630}
								loading="lazy"
								decoding="async"
								className="aspect-[1200/630] w-full rounded-xl object-cover"
							/>
						}
						eyebrow={
							<>
								<time dateTime={post.published}>
									{formatPostDate(post.published)}
								</time>{" "}
								<span aria-hidden="true">·</span> {post.minutes} min read
							</>
						}
						title={
							<h2>
								<AppLink
									className="plain-link underline-offset-4 hover:underline"
									to="/blog/$postSlug"
									params={{ postSlug: post.slug }}
								>
									{post.title}
								</AppLink>
							</h2>
						}
						description={post.description}
						footer={
							<AppLink
								to="/blog/$postSlug"
								params={{ postSlug: post.slug }}
								className="guide-link plain-link"
							>
								Read the post
								<ArrowUpRightIcon size={16} aria-hidden="true" />
								<span className="sr-only">: {post.title}</span>
							</AppLink>
						}
					/>
				))}
			</BentoGrid>
		</main>
	);
}
