import { createFileRoute, notFound } from "@tanstack/react-router";
import { BlogArticle } from "@/components/blog-article";
import { getBlogPost } from "@/content/blog";
import { pageHead } from "@/seo/pages";
import { blogPostStructuredData } from "@/seo/structured-data";

export const Route = createFileRoute("/blog/$postSlug")({
	loader: ({ params }) => {
		const post = getBlogPost(params.postSlug);
		if (!post) throw notFound();
		return post;
	},
	head: ({ loaderData, matches }) =>
		loaderData
			? {
					...pageHead(`/blog/${loaderData.slug}`, matches),
					scripts: [blogPostStructuredData(loaderData)],
				}
			: pageHead("/404", matches),
	component: BlogPostPage,
});

function BlogPostPage() {
	const post = Route.useLoaderData();
	return <BlogArticle key={post.slug} post={post} />;
}
