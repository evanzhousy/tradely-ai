import { Link } from "@tanstack/react-router";
import { Breadcrumb, BreadcrumbItem } from "@tradely/ui/components/breadcrumb";
import { buttonVariants } from "@tradely/ui/components/button";
import { InteractiveHoverLink } from "@tradely/ui/components/interactive-hover-button";
import { ExternalLinkIcon } from "lucide-react";
import { type ComponentProps, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { useAnalytics } from "@/analytics/context";
import { EnglishOnlyNote } from "@/components/english-only-note";
import { type BlogPost, formatPostDate } from "@/content/blog";
import { CLAUDE_DIRECTORY_URL } from "@/content/connector";
import { PageIntro } from "./page-intro";
import { ScrollProgress } from "./scroll-progress";
import { TableOfContents } from "./table-of-contents";

const isExternal = (href: string) => /^https?:\/\//.test(href);

/** Links toward the Claude connector are counted, from wherever they sit in a post. */
const connectorDestination = (href: string) =>
	href === CLAUDE_DIRECTORY_URL
		? ("claude_directory" as const)
		: href === "/connector"
			? ("connector_page" as const)
			: undefined;

function PostLink({
	href,
	children,
	className,
	onOpen,
}: {
	href: string;
	children: ComponentProps<"a">["children"];
	className: string;
	onOpen: (href: string) => void;
}) {
	if (href.startsWith("/"))
		return (
			<Link to={href} className={className} onClick={() => onOpen(href)}>
				{children}
			</Link>
		);
	return (
		<a
			href={href}
			className={className}
			onClick={() => onOpen(href)}
			{...(isExternal(href)
				? { target: "_blank", rel: "noopener noreferrer" }
				: {})}
		>
			{children}
			{isExternal(href) ? (
				<>
					<ExternalLinkIcon
						aria-hidden="true"
						size={13}
						className="ms-1 inline align-[-0.1em]"
					/>
					<span className="sr-only"> (opens in a new tab)</span>
				</>
			) : null}
		</a>
	);
}

export function BlogArticle({ post }: { post: BlogPost }) {
	const { capture } = useAnalytics();
	const article = useRef<HTMLElement>(null);
	const onOpen = (href: string) => {
		const destination = connectorDestination(href);
		if (destination)
			capture("connector_link_opened", { surface: "blog", destination });
	};
	const markdown: Components = {
		a: ({ href = "", children }) => (
			<PostLink
				href={href}
				onOpen={onOpen}
				className="font-medium underline underline-offset-4"
			>
				{children}
			</PostLink>
		),
		ul: ({ children }) => (
			<ul className="flex list-disc flex-col gap-2 ps-6">{children}</ul>
		),
		ol: ({ children }) => (
			<ol className="flex list-decimal flex-col gap-2 ps-6">{children}</ol>
		),
		code: ({ children }) => (
			<code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">
				{children}
			</code>
		),
	};
	return (
		<main lang="en" className="page-shell">
			<EnglishOnlyNote />
			<ScrollProgress target={article} label="Reading progress" />
			<Breadcrumb aria-label="Breadcrumb">
				<BreadcrumbItem href="/">Home</BreadcrumbItem>
				<BreadcrumbItem href="/blog">Blog</BreadcrumbItem>
				<BreadcrumbItem>{post.title}</BreadcrumbItem>
			</Breadcrumb>
			<article ref={article} className="flex flex-col gap-10">
				<PageIntro
					eyebrow={`Tradely blog · ${post.minutes} min read`}
					title={post.title}
					description={post.description}
				>
					<p className="text-muted-foreground text-sm">
						By Tradely ·{" "}
						<time dateTime={post.published}>
							{formatPostDate(post.published)}
						</time>
						{post.updated ? (
							<>
								{" "}
								· Updated{" "}
								<time dateTime={post.updated}>
									{formatPostDate(post.updated)}
								</time>
							</>
						) : null}
					</p>
					{post.action && isExternal(post.action.href) ? (
						<a
							href={post.action.href}
							target="_blank"
							rel="noopener noreferrer"
							className={buttonVariants({
								size: "lg",
								className: "self-start",
							})}
							onClick={() => onOpen(post.action?.href ?? "")}
						>
							{post.action.label}
							<ExternalLinkIcon
								data-icon="inline-end"
								aria-hidden="true"
								size={15}
							/>
							<span className="sr-only"> (opens in a new tab)</span>
						</a>
					) : post.action ? (
						<InteractiveHoverLink
							size="lg"
							className="self-start"
							render={
								<Link
									to={post.action.href}
									onClick={() => onOpen(post.action?.href ?? "")}
								/>
							}
						>
							{post.action.label}
						</InteractiveHoverLink>
					) : null}
				</PageIntro>
				<figure className="flex flex-col gap-3">
					<img
						src={post.image.src}
						alt={post.image.alt}
						width={1200}
						height={630}
						className="w-full max-w-4xl rounded-2xl border border-border"
						decoding="async"
					/>
					<figcaption className="text-muted-foreground text-sm">
						{post.image.caption}
					</figcaption>
				</figure>
				<div className="reading-layout">
					<TableOfContents label="In this post" items={post.sections} />
					<div className="reading-body flex flex-col gap-10">
						{post.sections.map((section) => (
							<section
								key={section.id}
								id={section.id}
								aria-labelledby={`${section.id}-heading`}
								className="reading-section"
							>
								<h2
									id={`${section.id}-heading`}
									className="mb-4 font-semibold text-2xl text-display"
								>
									{section.title}
								</h2>
								<div className="flex flex-col gap-5 leading-8">
									<ReactMarkdown components={markdown}>
										{section.body}
									</ReactMarkdown>
								</div>
							</section>
						))}
						<nav
							aria-label="More from Tradely"
							className="flex flex-wrap gap-3 border-border border-t pt-8"
						>
							<Link
								to="/blog"
								className={buttonVariants({ variant: "outline" })}
							>
								All posts
							</Link>
							<Link
								to="/courses/tradingflow-foundations"
								className={buttonVariants({ variant: "outline" })}
							>
								Explore the free course
							</Link>
						</nav>
					</div>
				</div>
			</article>
		</main>
	);
}
