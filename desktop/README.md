# JARVIS 3.0 pre PC

## Spustenie na Windows

1. Nainštalujte [Node.js LTS](https://nodejs.org/) vo verzii 22 alebo novšej.
2. Stiahnite a rozbaľte celý repozitár. Priečinky `desktop` a `docs` musia byť vedľa seba.
3. Dvojklikom otvorte `desktop/start-windows.cmd`. V skrytej výzve zadajte kľúč zo stránky [OpenAI API keys](https://platform.openai.com/api-keys). Ak chcete použiť len lokálne funkcie a manuálne odovzdanie otázky do ChatGPT, stlačte Enter.
4. V prehliadači na adrese [127.0.0.1:4317](http://127.0.0.1:4317/) otvorte **Rozhovor** a zadajte otázku. Na ukončenie zatvorte okno servera alebo v ňom stlačte Ctrl+C.

Ak už máte `OPENAI_API_KEY` vo svojom prostredí, spúšťač použije existujúcu hodnotu. Na iných systémoch použite `node desktop/server.mjs` s rovnakou premennou prostredia a ručne otvorte lokálnu adresu.

## Rozhovor

Bežná otázka s nastaveným kľúčom dostane odpoveď priamo v JARVIS. Príkazy na zistenie času, dátumu, uloženie poznámky alebo pridanie úlohy sa spracúvajú lokálne. Fotografiu môžete vybrať v samostatnom okne ChatGPT.

API použije aktuálnu otázku a najviac osem predchádzajúcich správ z tohto API režimu. Lokálne poznámky, úlohy a fotografie sa neprikladajú. Predvolený model je `gpt-6-luna`. Iný dostupný model pre Responses API môžete nastaviť premennou `OPENAI_MODEL`. Požiadavka je obmedzená na 1 000 výstupných tokenov. API má vlastné účtovanie v [OpenAI Platform](https://platform.openai.com/settings/organization/billing/overview).

Kľúč používa iba lokálny proces na počítači. Rozhranie ukladá rozhovor, poznámky a úlohy pod adresou `127.0.0.1:4317` vo vašom prehliadači. Dáta z verzie na GitHub Pages zostávajú v úložisku jej webovej adresy. Obe úložiská fungujú samostatne.
