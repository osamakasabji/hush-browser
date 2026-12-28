#!/bin/sh
# Removes Hush. Bookmarks, passwords and settings stay in ~/.config/hush until you delete that folder.
data=${XDG_DATA_HOME:-$HOME/.local/share}
rm -rf "$HOME/.local/opt/hush" "$data/applications/hush.desktop"
if [ -L "$HOME/.local/bin/hush" ]; then rm -f "$HOME/.local/bin/hush"; fi
for d in "$data"/icons/hicolor/*/apps; do rm -f "$d/hush.png" "$d/hush.svg"; done
update-desktop-database "$data/applications" >/dev/null 2>&1 || true
echo "Hush is removed. Your data is still in $HOME/.config/hush"
