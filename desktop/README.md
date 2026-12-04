# JARVIS 3.0 pre PC

JARVIS je pracovný vstup pre BOZP, ochranu pred požiarmi a vývoj aplikácií. Záznam z obhliadky, úloha pre klienta aj zadanie na úpravu aplikácie prechádzajú rovnakým postupom od zistenia cez termín až po overenie. [Koncepcia ďalšieho vývoja](KONCEPCIA.md).

## Spustenie na Windows

1. Nainštalujte [Node.js LTS](https://nodejs.org/) vo verzii 22 alebo novšej.
2. Stiahnite a rozbaľte celý repozitár. Priečinky `desktop` a `docs` musia byť vedľa seba.
3. Dvojklikom otvorte `desktop/start-windows.cmd`. Aplikácia sa otvorí v predvolenom prehliadači na [127.0.0.1:4317](http://127.0.0.1:4317/).
4. V Pracovnom centre rozbaľte **Nastavenie a skúška PC**. Nastavte oslovenie, tému a hlas. Tlačidlami si môžete overiť diktovanie, prehrávanie a lokálne ukladanie.
5. Na ukončenie zatvorte okno servera alebo v ňom stlačte Ctrl+C.

Na počítači s Node.js sa dá aplikácia spustiť aj príkazom `node desktop/server.mjs` z koreňa repozitára. Ak sa prehliadač neotvorí automaticky, použite adresu uvedenú v okne servera. Na diktovanie skúste Chrome, ak váš prehliadač nerozpoznáva reč. Hlasová služba prehliadača môže vyžadovať internet. Klávesnicový režim, pracovné záznamy, export a miestne príkazy fungujú aj bez internetu.

## Bežná práca

- **Nový záznam** eviduje zistenie alebo zadanie, klienta alebo aplikáciu, pracovisko alebo modul, zodpovednú osobu, termín, ďalší krok a podklady. Stav alebo text zmeníte otvorením riadka.
- **Stiahnuť Markdown** vyexportuje uloženú verziu jedného záznamu. Výstup sa dá použiť ako koncept správy alebo zadanie pre GitHub.
- **Nastavenia → Exportovať lokálne údaje** vytvorí JSON s históriou, poznámkami, jednoduchými úlohami a pracovnými záznamami.
- **Rozhovor** a **Hlas** podporujú miestne príkazy ako „koľko je hodín“, „aký je dnes dátum“, „pridaj úlohu: dohodnúť kontrolu“ a „zapamätaj si: potvrdiť termín obhliadky“.

PC režim nevyžaduje žiadny účet ani API kľúč. Pracovné dáta sa ukladajú v konkrétnom prehliadači pod adresou `127.0.0.1:4317`. Iný prehliadač, profil alebo adresa používa vlastné úložisko.
