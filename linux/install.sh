#!/bin/sh
# Installs Hush for your own user account. No administrator rights are needed.
# Run it again with a newer version to update: bookmarks, passwords and settings live elsewhere and stay.
set -e
if [ "$(id -u)" = 0 ] && [ -z "$HUSH_AS_ROOT" ]; then echo "Run this as yourself, without sudo."; exit 1; fi
if [ "$(uname -m)" != x86_64 ]; then echo "This version is for 64-bit Intel and AMD computers. This one is $(uname -m)."; exit 1; fi
from=$(dirname "$(readlink -f "$0")")
data=${XDG_DATA_HOME:-$HOME/.local/share}; to=$HOME/.local/opt/hush
if [ "$from" = "$to" ]; then echo "Hush is already installed here. To remove it, run uninstall.sh."; exit 1; fi
for p in $(pgrep -u "$(id -u)" -x "hush-bin|wren-bin" 2>/dev/null); do
  case "$(readlink -f "/proc/$p/exe" 2>/dev/null)" in "$to/hush-bin"|"$HOME/.local/opt/wren/wren-bin") echo "The browser is open. Close it, then run this again."; exit 1;; esac
done
mkdir -p "$HOME/.local/opt" "$HOME/.local/bin" "$data/applications"
rm -rf "$to.new"; cp -a "$from" "$to.new"           # copy first, so a full disk never leaves half a browser
rm -rf "$to.old"; if [ -e "$to" ]; then mv "$to" "$to.old"; fi
mv "$to.new" "$to"; rm -rf "$to.old"
ln -sf "$to/hush" "$HOME/.local/bin/hush"
for n in 16 32 48 64 128 256; do mkdir -p "$data/icons/hicolor/${n}x$n/apps"; cp "$to/icons/$n.png" "$data/icons/hicolor/${n}x$n/apps/hush.png"; done
mkdir -p "$data/icons/hicolor/scalable/apps"; cp "$to/icons/hush.svg" "$data/icons/hicolor/scalable/apps/hush.svg"
# The full path to the icon: some desktops, COSMIC for one, do not notice a new icon by name until the next sign-in
sed -e "s|@DIR@|$to|g" -e "s|^Icon=.*|Icon=$to/icons/256.png|" "$to/hush.desktop" > "$data/applications/hush.desktop"
# Hush was called Wren before 4.0: take the old program out. Its data stays, and Hush goes on using it.
if [ -d "$HOME/.local/opt/wren" ]; then
  old=$(xdg-settings get default-web-browser 2>/dev/null || true)
  rm -rf "$HOME/.local/opt/wren" "$data/applications/wren.desktop"; if [ -L "$HOME/.local/bin/wren" ]; then rm -f "$HOME/.local/bin/wren"; fi
  for d in "$data"/icons/hicolor/*/apps; do rm -f "$d/wren.png" "$d/wren.svg"; done
  if [ "$old" = wren.desktop ]; then xdg-settings set default-web-browser hush.desktop 2>/dev/null || true; fi
fi
update-desktop-database "$data/applications" >/dev/null 2>&1 || true
gtk-update-icon-cache -q -t "$data/icons/hicolor" >/dev/null 2>&1 || true
kbuildsycoca6 >/dev/null 2>&1 || true
missing=$(LD_LIBRARY_PATH="$to" ldd "$to/libxul.so" 2>/dev/null | awk '/not found/ {print $1}' | sort -u | tr '\n' ' ')
if [ -n "$missing" ]; then echo "Hush is installed, but your system lacks: $missing"; echo "Install the packages that contain them, then open Hush."; exit 1; fi
echo "Done. Hush is in your applications menu. You can delete the folder you ran this from."
