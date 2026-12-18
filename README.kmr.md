# GitBaz

![Banner](.github/banner.png)

[English](README.md) · Kurmancî

Konteksta beşdarên GitHubê bi nêrînekê.

> Di Kurdî de "baz" navê teyrê nêçîrê ye (bi Îngilîzî "falcon"), ew ajalê ku çavên wî ji hemûyan tûjtir in.

## Taybetmendî

- Puandana beşdaran (pîvaneke 100 puanî li ser PR, commit, rêjeya merge, temenê hesabê, şopîneran)
- Pergala astan: Newcomer, Regular, Contributor, Trusted, Maintainer
- Badge: First-Timer, Issue Reporter, Sharp Eye, Prolific, Veteran, Popular, New Account
- Puandana li gorî depoyê
- Panelên kontekstê yên PR/Issue/Discussion
- Naskirina botan
- Naskirina PRên ku AI çêkirine
- Tenduristiya depoyê bi rêya OpenSSF Scorecard
- Heatmapa çalakiyan û rêzên li pey hev
- Analîza bus factor (rîska beşdaran li asta depoyê)
- Naskirina siloyên zanînê (xwedîtiya pelan li asta PRê bi rêya git blame)
- Entegrasyona Vouch (vouch/denounce/unvouch bi rêya VOUCHED.td)
- CLI + Extensiona Chrome

## Sazkirin

### CLI

```bash
git clone https://github.com/happyhackingspace/gitbaz.git
cd gitbaz
bun install && bun run build

bunx gitbaz auth ghp_your_github_token
bunx gitbaz score octocat
bunx gitbaz score octocat --repo facebook/react
```

### Extensiona Chrome

<a href="https://chromewebstore.google.com/detail/gbppnbkklikljlpjpmfbfgldffcfcbal">
  <img src="https://developer.chrome.com/static/docs/webstore/branding/image/iNEddTyWiMfLSwFD6qGq.png" alt="Di Chrome Web Store de berdest e" height="58">
</a>

An ji çavkaniyê bar bike:

1. `bun install && bun run build`
2. `chrome://extensions/` veke, Developer mode çalak bike
3. Load unpacked -> `packages/extension/.output/chrome-mv3/`
4. Here Options a extensionê, GitHub PATa xwe binivîse
5. Here her issue, PR an discussioneke GitHubê

## Bikaranîna CLI

```bash
gitbaz auth <token>                           # Store GitHub PAT
gitbaz auth --status                          # Check authentication
gitbaz auth --clear                           # Remove stored token

gitbaz score <username>                       # Global score
gitbaz score <username> --repo owner/repo     # Repo-specific score
gitbaz score <username> --format json         # JSON output
gitbaz score <username> --format minimal      # One-line output

gitbaz pr owner/repo#123                      # PR context
gitbaz issue owner/repo#456                   # Issue context
gitbaz discussion owner/repo#789              # Discussion context
gitbaz repo owner/repo                        # Repository context
gitbaz activity <username>                    # Activity heatmap

gitbaz cache clear                            # Clear cached data
gitbaz cache stats                            # Show cache size
```

## Puandan

| Pêkhate | Puanê herî zêde | Çi dipîve |
|-----------|-----------|----------|
| PRên di depoyê de | 25 | Çalakiya di depoya taybet de |
| Rêjeya merge | 20 | Kalîteya beşdariyan (merge bûyî/hemû) |
| PRên giştî | 20 | Ezmûna giştî ya çavkaniya vekirî |
| Commit (sal) | 15 | Asta çalakiya dawî |
| Temenê hesabê | 10 | Dema li ser platformê |
| Şopîner | 10 | Naskirina civakê |

Dema ku konteksta depoyê neyê dayîn, 25 puanên depoyê li pêkhateyên din têne belavkirin.

## Pêşxistin

```bash
bun install          # Install dependencies
bun run build        # Build all packages
bun run test         # Run tests
bun run lint         # Lint check
bun run typecheck    # Type checking
```

### Avahî

```
packages/
  core/       # Scoring, API client, types, cache interface
  cli/        # Commander.js CLI
  extension/  # WXT Chrome extension (Manifest V3)
```

## Lîsans

MIT - [Happy Hacking Space](https://github.com/happyhackingspace)
