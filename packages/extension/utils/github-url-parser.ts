import type { ContributionRef, RepoContext } from "@happyhackingspace/gitbaz";

interface ParsedGitHubUrl {
	owner: string;
	repo: string;
	type: "issue" | "pull" | "discussion" | "repo" | "unknown";
	number?: number;
}

/** Extracts repo context and page type from a GitHub URL */
export const parseGitHubUrl = (url: string): ParsedGitHubUrl | undefined => {
	try {
		const parsed = new URL(url);
		if (parsed.hostname !== "github.com") return undefined;

		const [first, second, section, id] = parsed.pathname.split("/").filter(Boolean);
		if (!first || !second) return undefined;

		// Skip GitHub global/non-repo paths
		const NON_REPO_PREFIXES = [
			"settings",
			"marketplace",
			"explore",
			"topics",
			"sponsors",
			"issues",
			"pulls",
			"notifications",
			"new",
			"codespaces",
			"features",
			"trending",
			"collections",
			"events",
			"about",
			"pricing",
			"login",
			"signup",
			"organizations",
			"stars",
		];
		if (NON_REPO_PREFIXES.includes(first)) return undefined;

		// Org discussions: /orgs/X/discussions/N
		if (first === "orgs" && section === "discussions" && id) {
			return {
				owner: second,
				repo: "",
				type: "discussion",
				number: Number.parseInt(id, 10),
			};
		}

		// Other org pages (/orgs/X/...) — no repo context
		if (first === "orgs") {
			return { owner: second, repo: "", type: "unknown" };
		}

		let type: "issue" | "pull" | "discussion" | "repo" | "unknown" = "unknown";
		let number: number | undefined;

		if (section === "issues" && id) {
			type = "issue";
			number = Number.parseInt(id, 10);
		} else if (section === "pull" && id) {
			type = "pull";
			number = Number.parseInt(id, 10);
		} else if (section === "discussions" && id) {
			type = "discussion";
			number = Number.parseInt(id, 10);
		} else if (!section) {
			type = "repo";
		}

		return { owner: first, repo: second, type, number };
	} catch {
		return undefined;
	}
};

/** Resolves the real repo for org discussions from sidebar data-url */
const resolveOrgDiscussionRepo = (owner: string): string => {
	const sidebar = document.querySelector<HTMLElement>("#partial-discussion-sidebar[data-url]");
	const dataUrl = sidebar?.dataset.url;
	if (dataUrl) {
		const parts = dataUrl.split("/").filter(Boolean);
		if (parts.length >= 3 && parts[0] === owner) return parts[1] ?? "";
	}
	return "";
};

export const toRepoContext = (parsed: ParsedGitHubUrl): RepoContext => {
	let { repo } = parsed;
	if (!repo && parsed.type === "discussion") {
		repo = resolveOrgDiscussionRepo(parsed.owner);
	}
	return { owner: parsed.owner, repo };
};

export const toContributionRef = (parsed: ParsedGitHubUrl): ContributionRef | undefined => {
	if (parsed.number === undefined) return undefined;
	const { repo } = toRepoContext(parsed);
	if (!repo) return undefined;
	return { owner: parsed.owner, repo, number: parsed.number };
};
