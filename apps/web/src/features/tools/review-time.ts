/** A decision time in the reader's own time zone. Only for content that loads in the browser. */
export const reviewTime = (value: string) =>
	new Date(value).toLocaleString("en-US", {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
		timeZoneName: "short",
	});
