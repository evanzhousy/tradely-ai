/** TradingView's web components that Tradely uses. */
type Component = "tv-ticker-tag" | "tv-ticker-tape";

const loads = new Map<Component, Promise<unknown>>();

/**
 * TradingView's script for one of its web components, once per page: it registers the element. A
 * failed load can be retried.
 */
export function loadTradingView(component: Component, language: string) {
	let load = loads.get(component);
	if (!load) {
		load = import(
			/* @vite-ignore */ `https://widgets.tradingview-widget.com/w/${language}/${component}.js`
		).catch((error) => {
			loads.delete(component);
			throw error;
		});
		loads.set(component, load);
	}
	return load;
}
