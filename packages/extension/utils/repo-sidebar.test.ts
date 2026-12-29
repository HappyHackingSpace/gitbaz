import { describe, expect, it } from "vitest";
import { findRepoSidebar, getSidebarOffsetSelector, isInsideReactRoot } from "./repo-sidebar.js";

interface MockNodeInit {
	tag?: string;
	id?: string;
	className?: string;
	attrs?: Record<string, string>;
	textContent?: string;
	visible?: boolean;
	children?: MockNode[];
}

class MockNode {
	tag: string;
	id: string;
	className: string;
	attrs: Record<string, string>;
	textContent: string;
	visible: boolean;
	parent: MockNode | null = null;
	children: MockNode[];

	constructor(init: MockNodeInit) {
		this.tag = (init.tag ?? "div").toLowerCase();
		this.id = init.id ?? "";
		this.className = init.className ?? "";
		this.attrs = init.attrs ?? {};
		this.textContent = init.textContent ?? "";
		this.visible = init.visible ?? true;
		this.children = init.children ?? [];
		for (const child of this.children) {
			child.parent = this;
		}
	}

	private isEffectivelyVisible(): boolean {
		let cur: MockNode | null = this;
		while (cur) {
			if (!cur.visible) return false;
			cur = cur.parent;
		}
		return true;
	}

	getAttribute(name: string): string | null {
		if (name === "class") return this.className || null;
		if (name === "id") return this.id || null;
		return this.attrs[name] ?? null;
	}

	get classList() {
		const classes = this.className.split(/\s+/).filter(Boolean);
		return {
			contains: (cls: string) => classes.includes(cls),
		};
	}

	getClientRects() {
		return this.isEffectivelyVisible() ? [{ width: 320, height: 600 }] : [];
	}

	getBoundingClientRect() {
		return this.isEffectivelyVisible()
			? { width: 320, height: 600, x: 1032, y: 237 }
			: { width: 0, height: 0, x: 0, y: 0 };
	}

	matchesSingle(selector: string): boolean {
		const trimmed = selector.trim();
		if (trimmed.includes(">")) {
			const parts = trimmed.split(">").map((p) => p.trim());
			const childSel = parts[1];
			const parentSel = parts[0];
			if (!childSel || !parentSel) return false;
			return this.matchesSingle(childSel) && Boolean(this.parent?.matchesSingle(parentSel));
		}

		// [attr="val"] and [attr*="val"] checks first, then strip [...] before checking #id and .class
		for (const attrMatch of trimmed.matchAll(/\[([a-zA-Z0-9_-]+)(\*)?="([^"]+)"\]/g)) {
			const attrName = attrMatch[1];
			const isContains = attrMatch[2] === "*";
			const expected = attrMatch[3];
			if (!attrName || expected === undefined) continue;
			const actual = attrName === "class" ? this.className : this.attrs[attrName];
			if (actual === undefined) return false;
			if (isContains ? !actual.includes(expected) : actual !== expected) {
				return false;
			}
		}

		const withoutAttrs = trimmed.replace(/\[[^\]]*\]/g, "");

		// Simple tag check (h2, h3, aside, react-app, etc.)
		const tagMatch = withoutAttrs.match(/^([a-z0-9-]+)/i);
		if (tagMatch?.[1] && this.tag !== tagMatch[1].toLowerCase()) {
			return false;
		}

		// #id check
		const idMatch = withoutAttrs.match(/#([a-zA-Z0-9_-]+)/);
		if (idMatch?.[1] && this.id !== idMatch[1]) {
			return false;
		}

		// .class check
		for (const clsMatch of withoutAttrs.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
			const cls = clsMatch[1];
			if (cls && !this.className.split(/\s+/).includes(cls)) {
				return false;
			}
		}

		return true;
	}

	matches(selectorList: string): boolean {
		return selectorList.split(",").some((s) => this.matchesSingle(s));
	}

	closest(selectorList: string): MockNode | null {
		let cur: MockNode | null = this;
		while (cur) {
			if (cur.matches(selectorList)) return cur;
			cur = cur.parent;
		}
		return null;
	}

	querySelectorAll(selectorList: string): MockNode[] {
		const results: MockNode[] = [];
		const visit = (node: MockNode) => {
			for (const child of node.children) {
				if (child.matches(selectorList)) {
					results.push(child);
				}
				visit(child);
			}
		};
		visit(this);
		return results;
	}

	querySelector(selectorList: string): MockNode | null {
		return this.querySelectorAll(selectorList)[0] ?? null;
	}
}

const asRoot = (node: MockNode): ParentNode => node as unknown as ParentNode;

describe("findRepoSidebar", () => {
	it("selects the right-hand About pane (data-position=end) and skips left file-tree pane (data-position=start)", () => {
		const leftPane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [new MockNode({ tag: "h2", textContent: "Files" })],
		});
		const rightPane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [
				new MockNode({
					className: "borderGrid__VCnF9i",
					children: [new MockNode({ tag: "h2", textContent: "About" })],
				}),
			],
		});
		const doc = new MockNode({
			children: [
				new MockNode({ attrs: { "data-position": "start" }, children: [leftPane] }),
				new MockNode({ attrs: { "data-position": "end" }, children: [rightPane] }),
			],
		});

		expect(findRepoSidebar(asRoot(doc))).toBe(rightPane);
	});

	it("skips narrow/mobile About block inside SplitPageLayout.Header", () => {
		const headerAbout = new MockNode({
			className: "NarrowOnly__KfauzV",
			children: [
				new MockNode({
					className: "borderGrid__VCnF9i",
					children: [new MockNode({ tag: "h2", textContent: "About" })],
				}),
			],
		});
		const rightPane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [
				new MockNode({
					className: "borderGrid__VCnF9i",
					children: [new MockNode({ tag: "h2", textContent: "About" })],
				}),
			],
		});
		const doc = new MockNode({
			children: [
				new MockNode({
					tag: "header",
					attrs: { "data-component": "SplitPageLayout.Header" },
					children: [headerAbout],
				}),
				new MockNode({ attrs: { "data-position": "end" }, children: [rightPane] }),
			],
		});

		expect(findRepoSidebar(asRoot(doc))).toBe(rightPane);
	});

	it("skips stale PR/Issue SplitPageLayout.Pane lingering during Turbo navigation", () => {
		const stalePrPane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [
				new MockNode({
					id: "partial-discussion-sidebar",
					children: [new MockNode({ tag: "h2", textContent: "Reviewers" })],
				}),
			],
		});
		const doc = new MockNode({
			children: [new MockNode({ attrs: { "data-position": "end" }, children: [stalePrPane] })],
		});

		expect(findRepoSidebar(asRoot(doc))).toBeNull();
	});

	it("matches hashed borderGrid__ container and resolves enclosing SplitPageLayout.Pane", () => {
		const borderGrid = new MockNode({
			className: "borderGrid__VCnF9i",
			children: [new MockNode({ tag: "div", textContent: "No description" })],
		});
		const pane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [borderGrid],
		});
		const doc = new MockNode({ children: [pane] });

		expect(findRepoSidebar(asRoot(doc))).toBe(pane);
	});

	it("falls back to classic .Layout-sidebar when present and visible", () => {
		const classicSidebar = new MockNode({
			className: "Layout-sidebar",
			children: [new MockNode({ className: "BorderGrid" })],
		});
		const doc = new MockNode({ children: [classicSidebar] });

		expect(findRepoSidebar(asRoot(doc))).toBe(classicSidebar);
	});

	it("returns null instead of falling back to main content when no sidebar exists", () => {
		const doc = new MockNode({
			children: [
				new MockNode({ tag: "main", id: "repo-content-turbo-frame" }),
				new MockNode({ className: "repository-content" }),
				new MockNode({ tag: "aside", attrs: { role: "complementary" }, textContent: "Banner" }),
			],
		});

		expect(findRepoSidebar(asRoot(doc))).toBeNull();
	});

	it("skips hidden panes with zero client rects", () => {
		const hiddenPane = new MockNode({
			visible: false,
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [new MockNode({ className: "borderGrid__VCnF9i" })],
		});
		const visiblePane = new MockNode({
			visible: true,
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [new MockNode({ className: "borderGrid__VCnF9i" })],
		});
		const doc = new MockNode({
			children: [
				new MockNode({ attrs: { "data-position": "end" }, children: [hiddenPane] }),
				new MockNode({ attrs: { "data-position": "end" }, children: [visiblePane] }),
			],
		});

		expect(findRepoSidebar(asRoot(doc))).toBe(visiblePane);
	});

	it("identifies React-owned sidebars and returns a safe CSS offset selector", () => {
		const pane = new MockNode({
			attrs: { "data-component": "SplitPageLayout.Pane" },
			children: [
				new MockNode({
					className: "borderGrid__VCnF9i",
					children: [new MockNode({ tag: "h2", textContent: "About" })],
				}),
			],
		});
		const reactApp = new MockNode({
			tag: "react-app",
			attrs: { "app-name": "code-view", "data-ssr": "true" },
			children: [new MockNode({ attrs: { "data-position": "end" }, children: [pane] })],
		});
		const doc = new MockNode({ children: [reactApp] });

		expect(findRepoSidebar(asRoot(doc))).toBe(pane);
		expect(isInsideReactRoot(pane as unknown as Element)).toBe(true);
		expect(getSidebarOffsetSelector(pane as unknown as Element)).toBe(
			'[data-position="end"] > [data-component="SplitPageLayout.Pane"]',
		);
	});

	it("returns false for isInsideReactRoot on classic non-React ERB sidebars", () => {
		const classicSidebar = new MockNode({
			className: "Layout-sidebar",
			children: [new MockNode({ className: "BorderGrid" })],
		});
		const doc = new MockNode({ children: [classicSidebar] });

		expect(findRepoSidebar(asRoot(doc))).toBe(classicSidebar);
		expect(isInsideReactRoot(classicSidebar as unknown as Element)).toBe(false);
	});
});
