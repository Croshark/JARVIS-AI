# JARVIS 2.0 – slovenská edícia

## Aktualizácia cez GitHub (bez Node.js)
1. Rozbaľ ZIP. Otvor svoj repozitár JARVIS-AI a záložku Code.
2. Add file → Upload files. Presuň celý rozbalený priečinok `docs` (nie iba jeho obsah a nie ZIP) do okna GitHubu. Zachovaj cesty `docs/assets/...`.
3. Klikni Commit changes. V Settings → Pages nechaj main /docs. Po úspešnom nasadení v Actions otvor https://croshark.github.io/JARVIS-AI/.
4. Ak sa stále zobrazuje stará verzia, obnov stránku Ctrl+F5, prípadne ju zatvor a otvor znova. Na iPhone otvor Safari → Zdieľať → Pridať na plochu.

## Čo je nové
Nové samostatné rozhranie HTML/CSS/JS v docs; bez zostavovania. Animovaná časticová guľa, domovský prehľad, hlasový režim, chat, lokálne úlohy s termínmi, poznámky, história, export údajov, svetlá/tmavá téma, výber fotografií. Slovenčina. Lokálne príkazy: „Koľko je hodín?“, „Aký je dnes dátum?“, „Zapamätaj si ...“, „Pridaj úlohu ...“, „Aké mám úlohy?“. Údaje sú v prehliadači, nie synchronizované. Animácia reaguje na stav počúvania, spracovania a hovorenia, nie na meranú amplitúdu mikrofónu.

## AI
Plnohodnotná AI v novom rozhraní vyžaduje samostatnú bezpečnú HTTPS bránu. Brána zatiaľ nie je súčasťou balíka. Očakávaný POST JSON: {message: string, history: [{role,content}], notes: [string], image: string|null, language: "sk-SK"}. Odpoveď: {reply: string}. Voliteľný Authorization: Bearer <token> sa ukladá iba v pamäti počas relácie. Brána má overovať prístup, obmedzovať spotrebu a správne nastaviť CORS pre pôvod GitHub Pages; poskytovateľské API kľúče patria iba na server. Nové rozhranie posiela pri AI otázke text, posledné správy, poznámky a prípadnú fotografiu. Fotografia sa pred odoslaním zmenší; neukladá sa do histórie ako obrázok.

Pôvodná verzia zostáva prístupná z Nastavenia → Pôvodné rozhranie a poskytovatelia AI alebo docs/legacy.html. Zachované pôvodné zdrojové súbory na GitHube nie sú týmto balíkom prepísané. Pôvodný režim môže ukladať API kľúče v prehliadači; odporúčame používať novú serverovú bránu a nevkladať tajné kľúče do verejného repozitára. Nové rozhranie má samostatné lokálne úložisko; staré nastavenia sa nemigrujú.

## Obmedzenia
Hlas závisí od Web Speech API a hlasov zariadenia. Ak mikrofón nie je dostupný, použi diktovanie na klávesnici iPhone. PWA nepočúva neustále pri zamknutom telefóne. Plánovač je lokálny, bez prepojenia na Apple/Google kalendár, bez systémových notifikácií. Analýza fotiek vyžaduje multimodálnu AI bránu. JavaScript prešiel kontrolou syntaxe; vykreslenie v prehliadači, živé API a iPhone zatiaľ nie sú otestované.
