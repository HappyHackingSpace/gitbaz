const DISALLOWED_SIDEBAR_SELECTOR = [
	"#partial-discussion-sidebar",
	'[data-testid="issue-sidebar"]',
	'[data-testid="sticky-sidebar"]',
	".discussion-sidebar",
].join(", ");

const REPO_SIDEBAR_HEADINGS = new Set(["about", "releases", "languages", "contributors"]);

const isVisibleElement = (el: Element): boolean => {
	if (el.getClientRects().length === 0) return false;
	const rect = el.getBoundingClientRect();
	return rect.width > 0 && rect.height > 0;
};

/**
 * Returns true if the element lives inside a GitHub React root (`<react-app>` / `<react-partial>`).
 * Mutating DOM children inside a React-owned subtree can trigger React Error #418 hydration
 * mismatch loops or reconciliation crashes, so React sidebars must be mounted via an external portal.
 */
export const isInsideReactRoot = (el: Element): boolean =>
	el.closest("react-app, react-partial") !== null;

/**
 * Returns a stable CSS selector for reserving top padding above a React-owned sidebar
 * without mutating any DOM attributes or inline styles on React-managed elements.
 */
export const getSidebarOffsetSelector = (el: Element): string | null => {
	if (el.matches('[data-position="end"] > [data-component="SplitPageLayout.Pane"]')) {
		return '[data-position="end"] > [data-component="SplitPageLayout.Pane"]';
	}
	if (el.matches('[data-component="SplitPageLayout.Pane"]')) {
		return '[data-component="SplitPageLayout.Pane"]';
	}
	if (el.matches('[data-testid="issue-sidebar"]')) {
		return '[data-testid="issue-sidebar"]';
	}
	if (el.matches('[data-testid="sticky-sidebar"]')) {
		return '[data-testid="sticky-sidebar"]';
	}
	if (el.matches('[class*="CodeViewSidebar-module"]')) {
		return '[class*="CodeViewSidebar-module"]';
	}
	if (el.matches('[class*="borderGrid__"]')) {
		return '[class*="borderGrid__"]';
	}
	return null;
};

const isDisallowedRepoTarget = (el: Element): boolean => {
	// Never inject into page headers, narrow/mobile top banners, or start/left panes (e.g. file tree).
	if (el.closest('[data-component="SplitPageLayout.Header"]')) return true;
	if (el.closest('[class*="NarrowOnly"]')) return true;
	if (el.closest('[data-position="start"]')) return true;

	// Skip stale PR/issue/discussion sidebars that may linger briefly during Turbo navigation.
	if (
		el.matches(DISALLOWED_SIDEBAR_SELECTOR) ||
		el.querySelector(DISALLOWED_SIDEBAR_SELECTOR) !== null
	) {
		return true;
	}

	return false;
};

const looksLikeRepoSidebar = (el: Element): boolean => {
	if (el.querySelector('[class*="borderGrid"], .BorderGrid, [class*="sidebarSection"]')) {
		return true;
	}

	const headings = el.querySelectorAll("h2, h3");
	for (const heading of headings) {
		const text = heading.textContent?.trim().toLowerCase();
		if (text && REPO_SIDEBAR_HEADINGS.has(text)) {
			return true;
		}
	}

	return false;
};

const resolvePaneOrSelf = (el: Element): Element => {
	const pane = el.closest('[data-component="SplitPageLayout.Pane"]');
	if (pane && !isDisallowedRepoTarget(pane) && isVisibleElement(pane)) {
		return pane;
	}
	return el;
};

/**
 * Finds the right-hand repository "About" sidebar on GitHub repo pages.
 * Never falls back to main content areas so the panel cannot render on top of the repository.
 */
export const findRepoSidebar = (root: ParentNode = document): Element | null => {
	// 1. New React code-view layout: right-hand SplitPageLayout.Pane (data-position="end")
	const endPanes = root.querySelectorAll(
		'[data-position="end"] > [data-component="SplitPageLayout.Pane"]',
	);
	for (const el of endPanes) {
		if (isVisibleElement(el) && !isDisallowedRepoTarget(el) && looksLikeRepoSidebar(el)) {
			return el;
		}
	}

	// 2. Fallback React SplitPageLayout.Pane if GitHub changes the wrapper's data-position attribute
	const allPanes = root.querySelectorAll('[data-component="SplitPageLayout.Pane"]');
	for (const el of allPanes) {
		if (isVisibleElement(el) && !isDisallowedRepoTarget(el) && looksLikeRepoSidebar(el)) {
			return el;
		}
	}

	// 3. CSS-module sidebar grid containers (both legacy CodeViewSidebar-module and hashed borderGrid__)
	const gridSelectors = [
		'[class*="CodeViewSidebar-module"][class*="borderGrid"]',
		'[class*="CodeViewSidebar-module"]',
		'[class*="borderGrid__"]',
	];
	for (const selector of gridSelectors) {
		for (const el of root.querySelectorAll(selector)) {
			if (isVisibleElement(el) && !isDisallowedRepoTarget(el)) {
				return resolvePaneOrSelf(el);
			}
		}
	}

	// 4. Classic GitHub ERB layout sidebars
	const classicSelectors = [".Layout-sidebar", 'aside[role="complementary"]', ".BorderGrid"];
	for (const selector of classicSelectors) {
		for (const el of root.querySelectorAll(selector)) {
			if (!isVisibleElement(el) || isDisallowedRepoTarget(el)) continue;
			if (selector === 'aside[role="complementary"]' && !looksLikeRepoSidebar(el)) continue;
			return el;
		}
	}

	return null;
};

/**
 * Waits for GitHub's React layout to hydrate and render the right-hand About sidebar.
 * Never falls back to the main content area: injecting there puts the panel on top of the repository.
 */
export const waitForRepoSidebar = (timeoutMs = 15000): Promise<Element | null> => {
	const immediate = findRepoSidebar();
	if (immediate) return Promise.resolve(immediate);

	return new Promise((resolve) => {
		let settled = false;
		let checkTimer: ReturnType<typeof setTimeout> | undefined;
		const finish = (target: Element | null) => {
			if (settled) return;
			settled = true;
			observer.disconnect();
			clearTimeout(timer);
			if (checkTimer !== undefined) clearTimeout(checkTimer);
			resolve(target);
		};
		const scheduleCheck = () => {
			if (settled || checkTimer !== undefined) return;
			checkTimer = setTimeout(() => {
				checkTimer = undefined;
				if (settled) return;
				const target = findRepoSidebar();
				if (target) finish(target);
			}, 50);
		};
		const observer = new MutationObserver(scheduleCheck);
		const timer = setTimeout(() => finish(findRepoSidebar()), timeoutMs);
		observer.observe(document.documentElement, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["class", "data-ssr"],
		});
	});
};
