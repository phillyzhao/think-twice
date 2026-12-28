#!/bin/zsh
# app/build.sh [folder]   builds the game, wraps it in a small Mac app, and puts both in the folder (default ~/Downloads/<name of the game>)
# ID=local.something.else app/build.sh ...   makes a copy with its own, separate saved progress, for testing
# The name comes from "productName" in package.json. Nothing else has to change when it does.
set -e
root="${0:A:h:h}"; cd "$root"; name=$(node -p 'require("./package.json").productName'); version=$(node -p 'require("./package.json").version'); exe="${name//[^A-Za-z0-9]/}"
out="${1:-$HOME/Downloads/$name}"; app="$out/$name.app"; tmp="$root/.work/app"
mkdir -p "$tmp/cache" "$out"; export TMPDIR="$tmp" COPYFILE_DISABLE=1
node scripts/build.mjs; node scripts/licenses.mjs
# app/ears: whisper.cpp and its small model, for saying answers out loud. app/partner: llama-server, for "Practice your own".
new=(app/*.swift(N.om)); [[ "$tmp/game" -nt "$new[1]" ]] || swiftc -O -target arm64-apple-macos13.0 -module-cache-path "$tmp/cache" -import-objc-header app/ears/whisper.h -I app/ears app/*.swift app/ears/libwhisper.dylib -Xlinker -rpath -Xlinker @executable_path/../Frameworks -o "$tmp/game"
rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/game/voice"
cp -X "$tmp/game" "$app/Contents/MacOS/$exe"; chmod 755 "$app/Contents/MacOS/$exe"
sed -e "s/{{name}}/$name/g" -e "s/{{exe}}/$exe/g" -e "s/{{version}}/$version/g" -e "s/local.understudy.game/${ID:-local.understudy.game}/" app/Info.plist > "$app/Contents/Info.plist"
cp -X dist/index.html dist/LICENSES.txt "$app/Contents/Resources/game/"
for f in dist/voice/*.js(N); do cp -X "$f" "$app/Contents/Resources/game/voice/"; done
mkdir -p "$app/Contents/Frameworks" "$app/Contents/Resources/ears" "$app/Contents/Resources/partner"
cp -X app/ears/libwhisper.dylib "$app/Contents/Frameworks/"; cp -X app/ears/words.bin "$app/Contents/Resources/ears/"
cp -X app/partner/*(N.) "$app/Contents/Resources/partner/"
iconutil -c icns app/icon.iconset -o "$app/Contents/Resources/AppIcon.icns"
find "$app" -name '._*' -delete; chmod -R u+rwX,go+rX,go-w "$app"; find "$app/Contents/Resources" -type f -exec chmod 644 {} +; chmod 755 "$app/Contents/Resources/partner/llama-server"(N)
for f in "$app"/Contents/Frameworks/*.dylib(N) "$app"/Contents/Resources/partner/*(N.); do codesign --force --sign - "$f" 2>/dev/null; done
codesign --force --sign - "$app"
rm -rf "$out/In a browser"; mkdir -p "$out/In a browser"; cp -Rc "$app/Contents/Resources/game/" "$out/In a browser/"
sed -e "s/{{name}}/$name/g" -e "s/{{NAME}}/${name:u}/g" app/README.txt > "$out/Read me.txt"; cp -X dist/LICENSES.txt "$out/Licenses.txt"; chmod 644 "$out"/*.txt
du -sh "$app" "$out"; echo "$app"
