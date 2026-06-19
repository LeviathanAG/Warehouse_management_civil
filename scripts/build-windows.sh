#!/usr/bin/env bash
# Cross-compile the Windows .exe installer from Linux.
#
# Uses an isolated Rust toolchain kept under .toolchain/ + cargo-xwin (provides the MSVC CRT/SDK) + clang/lld.
# Tauri downloads NSIS automatically to build the installer.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export RUSTUP_HOME="$ROOT/.toolchain/rustup"
export CARGO_HOME="$ROOT/.toolchain/cargo"
# isolated toolchain first, then global ~/.cargo/bin for the cargo-xwin subcommand
export PATH="$CARGO_HOME/bin:$HOME/.cargo/bin:$PATH"

TARGET=x86_64-pc-windows-msvc

echo "==> Toolchain: $(cargo --version)"
echo "==> Building frontend"
npm run build

echo "==> Building Windows installer ($TARGET) via cargo-xwin"
npx tauri build --runner cargo-xwin --target "$TARGET"

echo
echo "==> Done. Installer(s):"
find src-tauri/target/"$TARGET"/release/bundle -name '*.exe' -o -name '*.msi' 2>/dev/null || true
