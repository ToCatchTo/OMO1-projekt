# Realizace frontendu – funkční prototyp

Prototyp webové aplikace pro proces **Realizace frontendu webové aplikace** (TO-BE model, Tomáš Terč).
Stack: React 19, TypeScript, Vite, MUI. Bez backendu – data žijí v `localStorage`, automatické
kroky (Service / Business Rule Tasky) provádí procesní engine v prohlížeči.

```bash
npm install
npm run dev          # vývojový server
npm run build        # produkční build do dist/
npm run build:single # celá aplikace v jednom index.html (dist-single/)
```

## Ovládání

- **Přepínač uživatele** vpravo nahoře nahrazuje přihlášení.
- **Průvodce** provede jedním projektem „Demo web" od založení po předání k nasazení (10 kroků);
  ve formulářích přidá tlačítko **Vyplnit ukázkově**.
- **Model procesu** (v navigaci): BPMN diagramy AS-IS a TO-BE a DMN tabulka, načtené přímo ze souborů
  ve složce `src/models/`. Diagramy jdou posouvat a přibližovat, sbalené podprocesy se dají otevřít.
- **Prezentace** (ikona v horní liště): stáhne prezentaci k obhajobě `src/assets/Realizace_frontendu_obhajoba.pptx`.
- **Simulace** (ikona baňky): posun času pro urgenci (F5), shoda backendu s API kontraktem (F24/F25),
  obnovení dat.

Aplikace startuje bez projektů – první vytvoří PM (nebo průvodce).

## Mapování požadavků

| ID | Kde v aplikaci |
|---|---|
| F1 | Designér odešle předávku → ověření proti checklistu |
| F2 | Designér → „Doplnit chybějící položky předávky" se seznamem chybějících položek |
| F3 | Kontrola obsahu po zahájení procesu a po každém dodání obsahu |
| F4 | Zpráva klientovi v portálu + formulář pro dodání obsahu |
| F5 | Po 3 pracovních dnech bez odpovědi jedna urgence (Simulace → posun času) |
| F6–F8 | FE developer → Odevzdat report (fáze statická verze / responzivita a SEO / napojení na API) |
| F9 | Detail reportu → Výsledek kontrol |
| F10 | DMN podle `src/models/review-path.dmn` (hit policy UNIQUE: R1 neprošlo → vrátit, R2 změna rozsahu → PM, R3 odchylky → designér, R4 → přijmout) |
| F11, F12 | Kontrolor → Přijmout / Vrátit s odůvodněním (odůvodnění povinné) |
| F13 | Po přijetí reportu responzivity a SEO se publikuje náhled |
| F14 | Tester ukončí test bez chyb → publikuje se finální verze |
| F15–F18 | Klient → Schválit / Odeslat komentáře (náhled i finální verze) |
| F19 | Každý komentář klienta → úkol `WEB-1xx` v Jiře (simulace) |
| F20, F21 | Tester → Zapsat chybu (komponenta povinná) |
| F22, F23 | FE / BE developer → Moje chyby (jen vlastní komponenta) |
| F24, F25 | Report napojení na API → kontraktové testy, nevyhovující endpointy ve výsledku kontrol |
| F26 | PM → Předat k nasazení |
| NF1 | Klient vidí jen své projekty, cizí projekt → „Přístup odepřen" |
| NF2 | Kontroly doběhnou za ~2 s (Odevzdaný → V automatické kontrole → výsledek) |
| NF3 | Schválení i komentář na jedné kartě, komentář = „Kde" + „Co upravit" |
| NF5 | Historie stavů reportu s časem a autorem |

F27 a NF4 jsou mimo rozsah prototypu.

## Co je navíc oproti zadání (minimum nutné pro běh)

- přepínač uživatele místo přihlášení, panel simulace, průvodce
- formulář „Nový projekt" – vstup procesu (design + požadavky klienta)
- API endpointy u projektu – vstup kontraktových testů
- tlačítko „Označit jako opravenou" u developera – jinak by chyba nedošla do stavu Opravená
- po komentáři klienta se připomínky zapracují novým reportem příslušné fáze (náhled → responzivita a SEO,
  finální verze → napojení na API)
- chyby ve stavu Opravená se stanou Ověřenými, když tester ukončí další test bez nových chyb

## Struktura

```
src/
  types.ts            datové entity (kap. 4)
  data/content.ts     texty, číselníky, checklist
  data/seed.ts        uživatelé a klienti
  process/engine.ts   přechody stavů a automatické kroky
  process/checks.ts   F1, F3, F9, F24
  process/dmn.ts      DMN tabulka (F10)
  process/tasks.ts    „Moje úkoly" pro role
  store/db.ts         store + localStorage + simulované přihlášení + stav průvodce
  guide/              průvodce
  models/             BPMN (AS-IS, TO-BE) a DMN soubory zobrazené na stránce Model procesu
  pages/              obrazovky podle rolí
```
