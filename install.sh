#!/bin/sh
# Vajra one-command installer for Linux, Termux and other Unix-like systems
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.sh | sh
# Downloads the standalone vajra binary from the latest GitHub release into
# ~/.local/bin (or $PREFIX/bin on Termux), adds it to PATH and verifies it works.
# Falls back to the Node.js runtime (vajra.js) on Termux or if the binary fails.
set -eu

DEFAULT_BASE="https://github.com/ramdularpandit516-sudo/vajra/releases/latest/download"
RAW_BASE="${VAJRA_RAW_BASE:-https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main}"
RAW_BASE="${RAW_BASE%/}"
BASE="${VAJRA_DOWNLOAD_BASE:-$DEFAULT_BASE}"
BASE="${BASE%/}"

say() { printf '%s\n' "$*"; }
warn() { printf '  %s\n' "$*" >&2; }

is_termux() {
  [ -n "${TERMUX_VERSION:-}" ] && return 0
  [ -d "/data/data/com.termux" ] && return 0
  [ "${PREFIX:-}" = "/data/data/com.termux/files/usr" ] && return 0
  return 1
}

if [ -n "${VAJRA_INSTALL_DIR:-}" ]; then
  BIN_DIR="$VAJRA_INSTALL_DIR"
elif is_termux; then
  BIN_DIR="${PREFIX:-/data/data/com.termux/files/usr}/bin"
else
  BIN_DIR="${HOME:-/tmp}/.local/bin"
fi
DATA_DIR="${VAJRA_HOME:-${HOME:-/tmp}/.vajra}"

mkdir -p "$BIN_DIR" 2>/dev/null || true
mkdir -p "$DATA_DIR" 2>/dev/null || true

fetch() {
  # fetch URL DEST — returns 0 on success
  url="$1"; dest="$2"; tmp="$dest.download"
  rm -f "$tmp"
  case "$url" in
    file://*|/*)
      path="${url#file://}"
      cp -f "$path" "$tmp" 2>/dev/null || return 1
      ;;
    *)
      if command -v curl >/dev/null 2>&1; then
        curl -fsSL --retry 2 --connect-timeout 20 -o "$tmp" "$url" || { rm -f "$tmp"; return 1; }
      elif command -v wget >/dev/null 2>&1; then
        wget -q -O "$tmp" "$url" || { rm -f "$tmp"; return 1; }
      else
        return 1
      fi
      ;;
  esac
  if [ ! -s "$tmp" ]; then rm -f "$tmp"; return 1; fi
  mv -f "$tmp" "$dest" || return 1
  return 0
}

ensure_path() {
  dir="$1"
  case ":${PATH:-}:" in
    *":$dir:"*) ;;
    *)
      PATH="$dir:$PATH"
      export PATH
      for rc in "$HOME/.profile" "$HOME/.bashrc" "$HOME/.zshrc"; do
        if [ -f "$rc" ] && ! grep -qs "VAJRA_PATH $dir" "$rc" 2>/dev/null; then
          printf '\n# VAJRA_PATH %s\ncase ":$PATH:" in *":%s:"*) ;; *) export PATH="%s:$PATH" ;; esac\n' "$dir" "$dir" "$dir" >> "$rc" 2>/dev/null || true
        fi
      done
      ;;
  esac
}

verify() {
  out=$("$1" version 2>/dev/null || true)
  case "$out" in
    *Vajra\ *.*.*) return 0 ;;
    *) return 1 ;;
  esac
}

say ""
say "  Vajra installer"
say "  ---------------"

ok=0
if is_termux; then
  warn "Termux detected — using the Node.js runtime (the standalone binary needs glibc)."
else
  os_name=$(uname -s 2>/dev/null || echo unknown)
  arch=$(uname -m 2>/dev/null || echo unknown)
  asset=""
  case "$os_name:$arch" in
    Linux:x86_64|Linux:amd64) asset="vajra-linux-x64" ;;
    Linux:aarch64|Linux:arm64) asset="vajra-linux-arm64" ;;
  esac
  if [ -n "$asset" ]; then
    target="$BIN_DIR/vajra"
    tmpbin="$BIN_DIR/.vajra-download"
    say "  downloading $asset ..."
    if fetch "$BASE/$asset" "$tmpbin"; then
      # verify ELF magic ("\177ELF")
      magic=$(od -An -tx1 -N4 "$tmpbin" 2>/dev/null | tr -d ' \n')
      if [ "$magic" = "7f454c46" ]; then
        chmod +x "$tmpbin" 2>/dev/null || true
        mv -f "$tmpbin" "$target"
        if verify "$target"; then
          ok=1
          ensure_path "$BIN_DIR"
          say "  installed: $target"
        else
          warn "downloaded binary could not run on this system — trying Node.js fallback..."
          rm -f "$target"
        fi
      else
        warn "downloaded file is not a valid ELF binary — trying Node.js fallback..."
        rm -f "$tmpbin"
      fi
    else
      warn "download failed — trying Node.js fallback..."
    fi
  else
    warn "no prebuilt binary for $os_name/$arch — trying Node.js fallback..."
  fi
fi

if [ "$ok" -ne 1 ]; then
  if ! command -v node >/dev/null 2>&1; then
    say ""
    say "  Could not install the standalone binary and Node.js is not installed."
    say "  On Termux: pkg install nodejs"
    say "  On other systems: install Node.js 18+ from https://nodejs.org and run this installer again."
    say "  Or download a binary manually: https://github.com/ramdularpandit516-sudo/vajra/releases"
    exit 1
  fi
  say "  installing Node.js fallback ..."
  js="$DATA_DIR/vajra.js"
  if ! fetch "$BASE/vajra.js" "$js"; then
    if ! fetch "$RAW_BASE/vajra.js" "$js"; then
      say "  Could not download vajra.js"
      exit 1
    fi
  fi
  wrapper="$BIN_DIR/vajra"
  cat > "$wrapper" <<EOF
#!/bin/sh
exec node "$js" "\$@"
EOF
  chmod +x "$wrapper" 2>/dev/null || true
  if ! verify "$wrapper"; then
    say "  Node.js fallback did not run correctly (Node 18+ is required)."
    exit 1
  fi
  ok=1
  ensure_path "$BIN_DIR"
  say "  installed (Node.js fallback): $wrapper"
fi

ver="$("$BIN_DIR/vajra" version 2>/dev/null | head -n 1 || true)"
say ""
say "  $ver"
say "  Installed! Open a new terminal (or run: export PATH=\"$BIN_DIR:\$PATH\") and try:"
say "    vajra run examples/hello.vj"
say "    vajra repl"
say "  Course: https://ramdularpandit516-sudo.github.io/vajra/course.html"
say ""
