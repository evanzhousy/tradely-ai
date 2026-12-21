import "react-tweet/theme.css";

import { useMemo } from "react";
import {
	enrichTweet,
	QuotedTweet,
	TweetActions,
	TweetBody,
	TweetContainer,
	TweetHeader,
	TweetInfo,
	TweetInReplyTo,
	TweetMedia,
	TweetReplies,
} from "react-tweet";
import type { Tweet } from "react-tweet/api";

/**
 * A post as X's own embed card, from X's data: X's layout with its pictures and video, drawn here
 * without X's script. A long post's embed stops at "Show more", so the whole text Tradely stored
 * stands in for the body then.
 */
export function XEmbed({
	tweet: data,
	fullText,
	language,
}: {
	tweet: Tweet;
	fullText: string | null;
	language?: string;
}) {
	const tweet = useMemo(() => enrichTweet(data), [data]);
	return (
		<div className="x-embed">
			<TweetContainer>
				<TweetHeader tweet={tweet} />
				{tweet.in_reply_to_status_id_str ? (
					<TweetInReplyTo tweet={tweet} />
				) : null}
				{tweet.note_tweet && fullText ? (
					<p lang={language} dir="auto" className="x-embed-full-text">
						{fullText}
					</p>
				) : (
					<TweetBody tweet={tweet} />
				)}
				{tweet.mediaDetails?.length ? <TweetMedia tweet={tweet} /> : null}
				{tweet.quoted_tweet ? <QuotedTweet tweet={tweet.quoted_tweet} /> : null}
				<TweetInfo tweet={tweet} />
				<TweetActions tweet={tweet} />
				<TweetReplies tweet={tweet} />
			</TweetContainer>
		</div>
	);
}
