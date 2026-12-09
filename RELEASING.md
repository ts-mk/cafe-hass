# Releasing

This repository (`ts-mk/cafe-hass`) is a downstream build of
[FezVrasta/cafe-hass](https://github.com/FezVrasta/cafe-hass). It carries
extra changes on top of upstream and publishes its own releases through HACS.

This repository is for the owner's own use, not for other people: it has
**Issues intentionally disabled** and no topics, and work is tracked in
upstream issues. `manifest.json` points `issue_tracker` at upstream. HACS
validation (`hacs.yml` and the release workflow) therefore ignores the
`issues` and `topics` checks on purpose, along with `brands`.

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Mirror of upstream `main`. Never gets our own commits. |
| `dev` | Upstream plus our changes. All releases are cut from here. |
| work branches | One per piece of work, branched off `dev`, squashed to one commit, rebased onto `origin/dev` and pushed straight to `dev` as a fast-forward (no pull request, no merge commit). The branch is deleted afterwards. |

Remotes in a local clone:

```bash
git remote add upstream git@github.com:FezVrasta/cafe-hass.git
git fetch upstream
```

## Version scheme

Versions look like `<upstream-base>.<N>+dev`, where `<upstream-base>` is the
upstream release that `dev` is currently based on:

- Upstream at `1.1.0` → our releases are `1.1.0.1+dev`, `1.1.0.2+dev`, … `1.1.0.10+dev`.
- When upstream releases a new version, merge it into `dev` (see below) and
  release that merge itself as `N = 0` on the new base; our own releases then
  continue at `N = 1`: upstream `1.2.0` → sync release `1.2.0.0+dev`, then
  `1.2.0.1+dev`, `1.2.0.2+dev`, ….
- `dev` is based on upstream `0.10.1`, so releases here are `0.10.1.1+dev`,
  `0.10.1.2+dev`, and so on.

Why this shape: HACS and Home Assistant compare versions with
`awesomeversion`. It ranks `1.1.0.N+dev` above the upstream `1.1.0` it is
built on, orders each `N` numerically (`1.1.0.10+dev` > `1.1.0.9+dev`), ranks
the next upstream release (`1.2.0`) above all of them, ranks the sync release
on that new base (`1.2.0.0+dev`) above every `1.1.0.N+dev`, and ranks the
following builds (`1.2.0.1+dev`, …) above both `1.2.0.0+dev` and `1.2.0`.
`1.2.0.0+dev` itself is neither above nor below upstream `1.2.0` (both `>` and
`<` are false), so it does not rank as newer than the upstream release it
merges. Checked against Home Assistant 2026.12.1, HACS 2.0.5 and
awesomeversion 25.8.0.

Rules:

- **Never reuse a version.** Every release gets a new `N`.
- **Git tag == GitHub Release tag == `v` + `manifest.json` version.** The
  manifest carries the bare version (`0.10.1.1+dev`, as Home Assistant expects)
  and the tag adds a leading `v` (`v0.10.1.1+dev`), the same as upstream (tag
  `v0.10.1`, manifest `0.10.1`). `release.yml` refuses to publish if
  `custom_components/cafe/manifest.json` disagrees with the tag.
- **Publish as a normal release, never a pre-release.** HACS hides
  pre-releases unless the user has turned on beta versions.
- Don't use `X.Y.Z+dev.N`: build metadata is ignored when ordering, so every
  `N` would compare equal.
- Don't use `.postN`: it ranks below the upstream release it builds on.
- Don't publish mirror releases of upstream versions here.

`custom_components/cafe/manifest.json` is the only file that carries the
release version. The frontend imports it for the version label in the
sidebar; the `package.json` versions are internal and are not changed.

## Release checklist

Pushing a version tag publishes the release; nobody creates it by hand.

1. Make sure everything for the release is merged into `dev` and CI is green.
2. Bump `"version"` in `custom_components/cafe/manifest.json` to the next
   version (e.g. `0.10.1.1+dev` → `0.10.1.2+dev`) in one commit pushed
   directly to **`dev`** (never `main`).
3. Push `dev` and wait for CI on that commit to go green.
4. Tag that commit with `v` followed by the manifest version and push the tag:

   ```bash
   git tag v0.10.1.2+dev
   git push origin v0.10.1.2+dev
   ```

5. The **Release** workflow does the rest. It refuses the tag unless it looks
   like `vX.Y.Z.N+dev`, matches the manifest version, points at a commit on
   `dev`, and has no release yet. It then runs HACS validation, builds the
   frontend, and publishes the release `C.A.F.E. v0.10.1.2+dev` with
   generated notes and `cafe.zip` / `cafe.tar.gz` attached (HACS installs
   those), as a normal release marked latest — never a pre-release or draft.
   Edit the notes afterwards if they need a user-facing summary.

If the workflow fails **before publishing** (no release exists for the tag),
delete the tag, fix the problem on `dev`, and tag again:

```bash
git tag -d v0.10.1.2+dev
git push origin :refs/tags/v0.10.1.2+dev
# fix on dev, push, wait for CI, then tag and push again
```

If a release for the version was already published, **never reuse that
version**: leave it, and release the fix as the next `N`.

## Syncing upstream

When upstream publishes a new release (say `1.2.0`), it is merged into `dev`
with a real merge commit (never rebased or squashed), and that merge commit is
released as `v1.2.0.0+dev`. Our own releases on that base then continue at
`v1.2.0.1+dev`, `v1.2.0.2+dev`, …. A daily automation does this.

1. Update `main` to match upstream exactly:

   ```bash
   git fetch upstream
   git checkout main
   git merge --ff-only upstream/main
   git push origin main
   ```

   If the fast-forward fails, `main` has drifted from upstream; find out why
   before forcing anything.

2. Merge it into `dev` on a sync branch:

   ```bash
   git checkout -b sync-upstream-1.2.0 dev
   git merge --no-ff --no-commit main
   ```

   Resolve conflicts. In `manifest.json`, keep our `version` format and our
   `documentation`/`issue_tracker` links, and set the version to the new base,
   `1.2.0.0+dev`, as part of the merge commit itself. Then `git commit`.

3. Fast-forward `dev` to the sync branch and push it (no pull request). The
   fast-forward keeps the merge commit as it is; this is the one case with a
   merge commit on `dev`, because upstream history must be preserved:

   ```bash
   git checkout dev
   git merge --ff-only sync-upstream-1.2.0
   git push origin dev
   git branch -d sync-upstream-1.2.0
   ```

4. Release the merge commit as above, tagging it `v1.2.0.0+dev`:

   ```bash
   git tag v1.2.0.0+dev
   git push origin v1.2.0.0+dev
   ```

   The next release of our own work on this base is `v1.2.0.1+dev`.

## Working on an issue

Issue work is tracked in upstream issues (FezVrasta/cafe-hass). Commit the
fix as one commit with the subject `Fixes upstream issue N`; the body starts
with the issue title, followed by the line
`Upstream: FezVrasta/cafe-hass issue N`.

Never write a hash sign followed by a number, an `owner/repo` reference with
a hash and number, or an issue URL in anything pushed here (commit messages,
docs, code). This fork has Issues disabled, so GitHub resolves such
references to the upstream issue and adds a visible "referenced this issue"
entry there.
