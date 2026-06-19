# Civil Warehouse — Inventory Management System

A Windows desktop app to track civil-engineering warehouse materials through
three states — **Incoming**, **In-house**, **Outgoing** — with vendors,
labourers, projects, configurable data, detailed stats, sessions and exports.

Built with **Tauri 2 + React + TypeScript + SQLite**. All data is stored
locally in a single SQLite file; no server or internet needed.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

## Features

- **3 movement tags** — Incoming (from vendors), In-house (adjustments),
  Outgoing (to a **project/site** or a **labourer**).
- **Vendors** — full details + "what stock this vendor supplied".
- **Labourers** — identity (skill, ID proof, wage) + "what material went to them".
- **Inventory** — live quantity on hand, weighted-average cost, total worth,
  low-stock flags.
- **Dashboard & Reports** — KPIs, incoming-vs-outgoing, spend by vendor,
  value by category (charts).
- **Configurable everything** — units of measure and custom fields for any
  entity (text/number/date/bool/select). All records are fully editable & deletable.
- **Sessions** — name, open/close, set active; every movement is stamped.
- **Export** — movements & inventory to CSV; full database backup (.db).

## Run in development

```bash
npm install
npm run tauri dev     # or: npx tauri dev
```

## Build the Windows installer (.exe) — three ways

### 1. GitHub Actions 

The workflow in
[.github/workflows/windows-build.yml](.github/workflows/windows-build.yml)
builds on a real Windows runner and uploads `*.exe` (NSIS) and `*.msi`
installers as downloadable artifacts. Tag a commit `v1.0.0` to also attach
them to a GitHub Release.

```bash
git init && git add . && git commit -m "init"
git tag v1.0.0
git push --tags     # then download the installer from the Actions/Releases tab
```

### 2. On a Windows machine (native)

```bash
npm install
npx tauri build
# installer at: src-tauri/target/release/bundle/nsis/*.exe
```

### 3. Cross-compile from Linux

Requires `clang`/`lld` and a Rust toolchain with the Windows target. This repo
keeps an isolated toolchain under `.toolchain/` so your global Rust setup is
untouched. See [scripts/build-windows.sh](scripts/build-windows.sh).

```bash
./scripts/build-windows.sh
```


- Developed with AI assistance, Will not be continuing development, but feel free to fork and improve it. Pull requests not guaranteed to be merged.