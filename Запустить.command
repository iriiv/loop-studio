#!/bin/zsh -f
cd "${0:A:h}" || exit 1
open -a 'Google Chrome' index.html 2>/dev/null || open index.html
