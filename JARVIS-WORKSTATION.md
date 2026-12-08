# JARVIS Workstation — offline pracovná stanica

Rozšírenie testovacej vetvy feature/local-ai. Najprv nainštalujte Python 3.10+ a jeden lokálny engine podľa JARVIS-DESKTOP.md. Na Windows spustite INSTALL-JARVIS-WORKSTATION.bat (internet len pri prvom stiahnutí závislostí) a potom START-JARVIS-WORKSTATION.bat. Pridajte pracovný priečinok, načítajte model. Odpojte internet alebo zablokujte odchádzajúce spojenia engine; vypnite cloudové funkcie. ChatGPT v rohu zostáva iba samostatný ručný odkaz. Lokálny engine musí byť spustený zvlášť.

## Funkcie
- Word, PDF, PPTX: generovanie z nadpisov, sekcií, textu a tabuliek. PDF používa lokálny Unicode font (Arial Windows alebo DejaVuSans na Linuxe).
- Word šablóny: vytvorte DOCX s premennými napr. {{ nazov }} a {{ datum }}. JARVIS vyplní jednoduché textové polia; ľubovoľný starý dokument sa automaticky nezmení na šablónu. Neznáme polia spôsobia chybu.
- Excel: vytvorenie skutočného XLSX s tabuľkou a grafom; PNG grafy (stĺpcový, čiarový, pruhový, koláčový).
- Analýza CSV/TSV/XLSX: skupinové počty, súčty, priemery z reálneho zdroja. CSV predvolene čiarka, pre slovenské CSV možno zadať delimiter ";". Excel používa naposledy uložené hodnoty vzorcov, nie ich prepočítavanie. Výstup XLSX obsahuje zdroj a počet preskočených riadkov. Pri ručne dodaných údajoch treba overiť čísla.
- Tlačidlo Aktualizovať znalostnú databázu: SQLite FTS5 index textu z povolených priečinkov. Prežije reštart, podporuje diakritiku, ale nejde o vektorové/semantické vyhľadávanie. Indexuje najviac 5000 položiek na koreň v časovom limite, text do 60 000 znakov na súbor, PDF/Excel majú ďalšie limity z pôvodnej čítačky. Zmenené súbory sa nevracajú, kým neobnovíte index. Odobratie priečinka odstráni jeho záznamy z indexu. SQLite môže uchovávať zvyšky v databázových stránkach; pre úplné zmazanie indexu ukončite JARVIS a odstráňte knowledge.sqlite3 z ~/.jarvis-desktop.
- OCR: nainštalujte samostatný Tesseract a slovenské + anglické jazykové dáta; tesseract musí byť v PATH. JARVIS môže čítať obrázok z povoleného priečinka. Nie OCR skenovaných PDF.
- Prepis audia: voliteľne .jarvis-venv\Scripts\python.exe -m pip install faster-whisper a vopred stiahnutý CTranslate2 model Whisper. Tlačidlo Prepis audia vyžaduje lokálny modelový priečinok. Žiadne automatické sťahovanie pri prepise. Voliteľný mikrofón nahrá 8 sekúnd po potvrdení (sounddevice). Tlačidlo Prečítať používa lokálny Piper hlas ONNX + JSON a prehráva WAV vo Windows. Jednorazová inštalácia: .jarvis-venv\Scripts\python.exe -m pip install faster-whisper sounddevice piper-tts. Modely musia byť stiahnuté vopred; použite kompatibilný slovenský hlas. Kvalita hlasu a kompatibilita na PC neboli overené. Nie nepretržité počúvanie.
- Všetky výstupy sú nové súbory a pred zápisom vyžadujú potvrdenie. Existujúce jednoduché úpravy ostávajú s kontrolou odtlačku a zálohou.
- Nie automatické ovládanie Windows, úplný Docling/Chroma RAG ani zabalené EXE. Nie automaticky aktuálna legislatíva. Model musí zvládnuť štruktúrované JSON nástroje; slabé modely môžu zlyhať. Dlhé dokumenty rozdeľte na menšie výstupy.

## Kontrola
.jarvis-venv\Scripts\python.exe -m unittest test_workstation.py
Testuje tvorbu súborov, výpočet a index bez AI servera; reálne modely a GUI testujte na PC. Výsledky pred použitím odborne skontrolujte.
