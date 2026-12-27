#!/bin/bash
# Kullanım: new-app.sh <kısa_ad> <paket_soneki> "<Uygulama Adı>" <renk1> <renk2>
set -e
ID=$1; PKG=$2; NAME="$3"; C1=$4
D=/home/claude/apps/$ID
rm -rf $D && cp -r /home/claude/kredi $D && cd $D && rm -rf .git node_modules dist
sed -i "s/com\.myayla\.kredihesapla/com.myayla.$PKG/g" capacitor.config.json android/app/build.gradle android/app/src/main/res/values/strings.xml android/app/src/main/java/com/myayla/kredihesapla/MainActivity.java
mv android/app/src/main/java/com/myayla/kredihesapla android/app/src/main/java/com/myayla/$PKG
grep -rl "kredihesapla" android 2>/dev/null | xargs -r sed -i "s/kredihesapla/$PKG/g"
sed -i "s/Kredi Hesaplama/$NAME/g" capacitor.config.json native.config.json index.html android/app/src/main/res/values/strings.xml
sed -i "s/#0e9f6e/$C1/g" capacitor.config.json
sed -i "s/\"kredi-app\"/\"$ID-app\"/" package.json package-lock.json
sed -i "s/Kredi Hesaplama Android/$NAME Android/; s/kredi-android/$ID-android/; s/builds-kredi/builds-$ID/g; s/kredi\.aab/$ID.aab/g; s/kredi\.apk/$ID.apk/g; s/branches: \[kredi\]/branches: [$ID]/" .github/workflows/android.yml
sed -i 's/"versionCode": [0-9]*/"versionCode": 1/; s/"versionName": "[^"]*"/"versionName": "1.0.0"/' native.config.json
grep -rn "kredi" --exclude-dir=node_modules . | grep -v "src/main.js" | grep -v "res/mipmap\|res/drawable" | head
echo "OK $D"
