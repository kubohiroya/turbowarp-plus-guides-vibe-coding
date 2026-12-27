#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# Playwright's --with-deps step has already refreshed the runner's APT indexes.
set -euo pipefail

packages=(fontconfig fonts-noto-cjk python3-pil)
install_options=(-y --no-install-recommends --no-remove)
sources_options=()
download() {
    # Limit only network operations. Never interrupt dpkg while it installs packages.
    sudo timeout --kill-after=10s 180s apt-get "${sources_options[@]}" "${install_options[@]}" --download-only install "${packages[@]}"
}

if ! download; then
    echo "::warning::Diagram dependency download failed or stalled. Retrying from the Ubuntu archive."
    # Use signed Ubuntu 24.04 archives for this invocation only, without changing runner sources.
    sources=$(mktemp --suffix=.list)
    trap 'rm -f "$sources"' EXIT
    cat > "$sources" <<'SOURCES'
deb https://archive.ubuntu.com/ubuntu noble main
deb https://archive.ubuntu.com/ubuntu noble-updates main
deb https://security.ubuntu.com/ubuntu noble-security main
SOURCES
    sources_options=(-o "Dir::Etc::sourcelist=$sources" -o Dir::Etc::sourceparts=-)
    sudo timeout --kill-after=10s 120s apt-get "${sources_options[@]}" -o APT::Get::List-Cleanup=false update --error-on=any
    download
fi

sudo apt-get "${sources_options[@]}" "${install_options[@]}" --no-download install "${packages[@]}"
