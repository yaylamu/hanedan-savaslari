cd /home/claude/hanedan/design/raw
sed -i 's#https://s16-kling#https://s15-kling#' ../urls.txt
while read n u; do [ -f "$n.img" ] || curl -s -m 90 -o "$n.img" "$u"; done < ../urls.txt
ls | tr '\n' ' '
