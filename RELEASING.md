# Releasing

This repository (`ts-mk/cafe-hass`) is a downstream build of
[FezVrasta/cafe-hass](https://github.com/FezVrasta/cafe-hass). It carries
extra changes on top of upstream and publishes its own releases through HACS.

This repository is for the owner's own use, not for other people: it has
**Issues intentionally disabled** and no topics, and work is tracked in
upstream issues. `manifest.json` points `issue_tracker` at upstream. HACS
validation (`hacs.yml`) therefore ignores the
`issues` and `topics` checks on purpose, along with `brands`.

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Mirror of upstream `main`. Never gets our own commits. |
| `dev` | Upstream plus our changes. All releases are cut from here. |
| feature branches | One per piece of work, branched off `dev` and merged back into `dev` by pull request. |

Remotes in a local clone:

```bash
git remote add upstream git@github.com:FezVrasta/cafe-hass.git
git fetch upstream
```

## Version scheme

Versions look like `<upstream-base>.<N>+dev`, where `<upstream-base>` is the
upstream release that `dev` is currently based on:

- Upstream at `1.1.0` → our releases are `1.1.0.1+dev`, `1.1.0.2+dev`, … `1.1.0.10+dev`.
- When upstream releases a new version, sync it in (see below) and restart at
  `N = 1` on that version: upstream `1.2.0` → `1.2.0.1+dev`.
- `dev` is based on upstream `0.10.1`, so releases here are `0.10.1.1+dev`,
  `0.10.1.2+dev`, and so on.

Why this shape: HACS and Home Assistant compare versions with
`awesomeversion`. It ranks `1.1.0.N+dev` above the upstream `1.1.0` it is
built on, orders each `N` numerically (`1.1.0.10+dev` > `1.1.0.9+dev`), ranks
the next upstream release (`1.2.0`) above all of them, and ranks the first
build on that new base (`1.2.0.1+dev`) above `1.2.0`. Checked against Home
Assistant 2026.12.1, HACS 2.0.5 and awesomeversion 25.8.0.

Rules:

- **Never reuse a version.** Every release gets a new `N`.
- **Git tag == GitHub Release tag == `v` + `manifest.json` version.** The
  manifest carries the bare version (`0.10.1.1+dev`, as Home Assistant expects)
  and the tag adds a leading `v` (`v0.10.1.1+dev`), the same as upstream (tag
  `v0.10.1`, manifest `0.10.1`). `release.yml` fails the release if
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

1. Make sure everything for the release is merged into `dev` and CI is green.
2. On a branch off `dev`, bump `"version"` in
   `custom_components/cafe/manifest.json` to the next version
   (e.g. `0.10.1.1+dev` → `0.10.1.2+dev`).
3. Open a pull request into **`dev`** (never `main`) and merge it once CI passes.
4. Create the GitHub Release from `dev`:
   - Tag: `v` followed by the manifest version, e.g. `v0.10.1.2+dev`, targeting `dev`.
   - Title: `C.A.F.E. v0.10.1.2+dev`.
   - Notes: the user-facing changes since the previous release.
   - Leave **"Set as a pre-release" unchecked**; publish it as a normal release.
5. Check the **Release** workflow run: it verifies the version and attaches
   `cafe.zip` and `cafe.tar.gz`, which HACS installs. If the version check
   fails, delete the release and tag, fix the manifest on `dev`, and release
   again with a new version.

## Syncing upstream

When upstream publishes a new release (say `1.2.0`):

1. Update `main` to match upstream exactly:

   ```bash
   git fetch upstream
   git checkout main
   git merge --ff-only upstream/main
   git push origin main
   ```

   If the fast-forward fails, `main` has drifted from upstream; find out why
   before forcing anything.

2. Merge it into `dev` on a branch, through a pull request:

   ```bash
   git checkout -b sync-upstream-1.2.0 dev
   git merge main
   ```

   Resolve conflicts. In `manifest.json`, keep our `version` format and our
   `documentation`/`issue_tracker` links, and set the version to the new base,
   `1.2.0.1+dev`.

3. Open a pull request into `dev`, merge it, and release as above (tag
   `v1.2.0.1+dev`).
