# OmniFM – Übergabe an das KI-Team

**Stand:** 08.12.2026, `main` = `f3891f5`, Version **3.21.0**.
Seit dem Tag `v3.21.0` ist nichts veröffentlicht. Das ganze OmniFM-Radio-Paket (#597–#609) und die Updates vom 07.12. liegen nur in `main`.

**Achtung, das Repo ist öffentlich.** In diese Datei, in Issues, PRs und Commits kommen keine Passwörter, Tokens, Schlüssel, Webhook-URLs, IP-Adressen, E-Mail-Adressen, Discord-IDs oder Kundendaten.

Diese Datei ist eine Momentaufnahme. Den laufenden Projektstand führt Fabian in seinem Obsidian-Vault, Notiz „01 Projekte/OmniFM Discord Bot“ mit Detailnotizen. `CLAUDE.local.md` (nicht im Git) verweist dorthin.

Angaben, die nicht sicher belegt sind, sind mit **(unsicher)** markiert.

---

## Zuerst lesen

| Datei | Wofür |
| --- | --- |
| `CLAUDE.md` | Stack, lokaler Check, Ratchet, Code-Regeln |
| `.claude/skills/omnifm-discord/SKILL.md` | Repo-Skill: Discord-UI, 9 Sprachen, Commander/Worker, Outbound, Sender, Check-Fallen |
| `docs/discord-design.md` | Regeln für jede Discord-Nachricht |
| `docs/omnifm-radio.md` | Eigener Sender (AzuraCast, Live-Erkennung, Ankündigung, DMs, Heimnetz) |
| `docs/staging.md` | Zweite Installation zum Testen |
| `BRAND-ASSETS.md`, `frontend/src/lib/brandAssets.js` | Logos und Markenfarben |
| `frontend/src/i18n/README.md` | Website-Übersetzungen |
| `.env.example` | Jede Einstellung, die der Code liest |
| `.github/pull_request_template.md` | Aufbau eines PR |

---

## 1. Projekt

### Zweck und Zielgruppe
OmniFM ist ein **24/7-Radio-Bot für Discord-Sprachkanäle**.
- Ein Commander-Bot („OmniFM DJ“) nimmt Befehle an. Worker-Bots („OmniFM 1 … 16“) spielen die Sender.
- Bedient wird er über Slash-Befehle, Panels in Discord, das Server-Dashboard auf der Website (`/dashboard`) und für den Betreiber die Owner-Konsole (`/admin`, nur Deutsch).
- **Zielgruppe** sind Admins von Discord-Servern, vor allem Gaming- und Community-Server.
- **Betreiber** ist IT-Tabelander (Inhaber Fabian). Die Lizenz ist proprietär (#540). Das Repo ist öffentlich, die Nutzung aber nicht frei.
- Am 11.11.2026 lief OmniFM auf 17 Servern mit 17 Bots.

### Geschäftsmodell
Es gibt drei Pläne, die Werte stehen an einer Stelle in `src/config/plan-features.js`:

| Plan | Bots | Bitrate | Reconnect | Favoriten | Eigene Sender |
| --- | --- | --- | --- | --- | --- |
| Free | 2 | 64k | 5000 ms | 3 | 0 |
| Pro | 8 | 128k | 1500 ms | 5 | 0 |
| Ultimate | 16 | 320k | 400 ms | 10 | 50 |

- Ab Pro gibt es Dashboard-Zugang, Rollenrechte (`/perm`), Wochen-Digest, Health und Vorfall-Alarme.
- Nur Ultimate hat eigene Sender-URLs, erweiterte Statistik, Failover-Regeln, Exporte/Webhooks und Jingles.
- Die Preise lassen sich in der Owner-Konsole überschreiben. Im Vault stehen 2,99 / 4,99 € **(unsicher, welcher Preis zu welchem Plan und Zeitraum gehört)**.
- **Es gibt keinen Kaufweg (#526).** Stripe ist entfernt (#321). Premium vergibt die Owner-Konsole per Code oder Lizenz, dazu gibt es einen Probemonat Pro.
  - Der Discord-Shop (#320) ist fertig, liegt aber hinter `discordShop.enabled`. Discord gibt ihn erst ab etwa 75 Servern frei.
  - **Entscheidung am 08.12.:** Auf den Discord-Shop warten, jetzt nichts umbauen.
- Ziel: Pro und Ultimate sollen auf Sicht von 3–5 Jahren eine echte Einnahmequelle werden.

### Stand

**Fertig und live**
- Bot mit etwa 120 Katalog-Sendern, Failover, Song-Erkennung (optional), Now-Playing-Panels, Favoriten, Umfragen, Ereignisse, Jingles, eigene Sender (Ultimate), verknüpfte Rollen, Saison-Deko, Status-Posts, Charts, Wochen-Rückblick.
- Website in 9 Sprachen (de, en, fr, es, it, pl, tr, pt, nl), Dashboard, Owner-Konsole mit Cockpit, Brand-Seite `/brand`.
- Datenschutz-Selbstauskunft und Löschung (`/mydata`, Website „Meine Daten“).
- Live läuft der Stand vom 26.11. **(unsicher, ob #607/#609 inzwischen per `./update.sh` aufgespielt sind)**.

**Gemergt, aber unveröffentlicht seit v3.21.0**
- **OmniFM Radio**, der eigene Sender (#572):
  - Katalog-Sender (#591)
  - Live-Erkennung (#592)
  - Zugriff aus dem Heimnetz (#599)
  - Ankündigung durch OmniFM 1 (#593)
  - DMs an Server-Besitzer (#594)
- Die Fehler beim Wiederherstellen der Sprachverbindungen (#605) und der Fehlalarm in `update.sh` (#604) sind behoben.

**Halb fertig**
- **OmniFM Radio** ist öffentlich noch versteckt (`OMNIFM_RADIO_PUBLIC=0`), bis die Musikrechte geklärt sind.
  - Offen sind #595 (LIVE-Abzeichen), #596 (Lücken vor dem öffentlichen Start) und #603 (beim Live-Test kam nichts in Discord an).
- **Node only (#291):** Branch `chore/node-only` ist stark veraltet und muss neu aufgesetzt werden. Danach kommt #284.
- **Geheimnisse verschlüsseln (#284):** Branch `feat/encrypted-secrets` baut auf #291 auf.
- **Discord Activity (#308):** Ein Prototyp ist gemergt, er wartet auf Discord.

**Geplant**
- Kaufweg (#526, wartet auf den Discord-Shop) und Kennzahlen (#527).
- Ein Release, das alles seit v3.21.0 bündelt.
- Später: aus Discord heraus auf OmniFM Radio senden (Stufe 3, noch kein Issue).

---

## 2. Architektur

### Prozesse

```
systemd: omnifm-backend   → src/entrypoints/api.js          öffentlicher Eingang :8001
systemd: omnifm-frontend  → serve build                      Website/Dashboard/Konsole :3000
systemd: omnifm-bot       → src/entrypoints/from-owner-config.mjs
                              liest Bots aus MongoDB owner_config.discord
                              ├─ >1 Bot  → split-supervisor.js
                              │             ├─ commander.js  (Slash-Befehle, Node-API :8002 lokal, Live-Erkennung)
                              │             └─ worker.js × n (spielen; je Worker ein Prozess)
                              └─ 1 Bot   → src/index.js (Monolith)
nginx / Reverse Proxy: /api/ → :8001, / → :3000
```

- `api.js` beantwortet Owner-Konsole, Website-Daten, Premium und Webhooks selbst. Dashboard, Login, Share-Karten, Logos, Cockpit und `/api/radio` leitet er an die Node-API im Commander weiter (`src/api/runtime-forward.js`).
- **Commander und Worker** teilen keinen Speicher. Sie reden über die Worker-Bridge: MongoDB `worker_bridge_commands`/`_status` plus eine IPC-„Doorbell“ (`src/core/worker-bridge.js`, `src/bot/remote-worker-handle.js`, `src/bot/worker-bridge-service.js`).
- Plan-Limits zählen Worker nach **Slot**, nicht nach BOT-Nummer (#520).
- Exit-Code 78 von `from-owner-config.mjs` bedeutet „kein Bot konfiguriert“. Dann startet systemd den Dienst nicht neu.

### Wichtige Ordner

| Pfad | Inhalt |
| --- | --- |
| `src/bot/` | Runtime (Voice, Wiedergabe, Restore, Reconcile, Panels, Befehle, Now-Playing) |
| `src/api/` | `server.js`, `routes/*`, `helpers/*`, `runtime-forward.js` |
| `src/services/` | Radio, Now-Playing, Charts, Operator-Alerts, Station-Health, Status-Page |
| `src/lib/` | Helfer, u. a. `safe-outbound-http.js`, `bot-i18n.js`, `store-policy.js` |
| `src/discord/ui/` | Design-System für Discord-Nachrichten |
| `src/config/` | `plan-features.js`, `plans.js`, Befehlsübersetzungen, Owner-Defaults |
| `src/core/` | Worker-Bridge, Doorbell, Entitlements |
| `src/*-store.js` | Datenzugriff je Thema |
| `frontend/` | React 19 + Vite 8, JSX in `.js`, kein Router-Paket (`lib/pageRouting.js`) |
| `backend/` | FastAPI, nur noch Rückweg bis #291 |
| `deploy/` | systemd-Vorlagen, nginx-Beispiel |
| `scripts/` | `local_check.py`, `release.mjs`, `staging.sh`, Generatoren |

### Daten
- In Produktion wird **nur in MongoDB** gespeichert (#292). Ohne MongoDB startet die Produktion nicht.
- JSON-Dateien unter `runtime-data/` gibt es nur in Entwicklung und Tests oder mit `OMNIFM_ALLOW_FILE_STORES=1`.
- Wichtige Collections:
  - Konfiguration: `owner_config`, `guild_settings`
  - Sender: `stations`, `stations_catalog_migrations`, `custom_stations`
  - Premium: `licenses`, `premium_state`
  - Bot-Zustand und Worker: `bot_state` (Restore-Ziele je Bot), `worker_bridge_*`
  - Statistik: `song_history`, `listening_*`
  - Betrieb: `runtime_incidents`, `operator_incidents`, `owner_audit`
  - Radio: `omnifm_radio_live`, `omnifm_radio_announcements`, `omnifm_radio_dm`

### Sender
- `stations.json` ist nur der Seed (120 Sender). Live gilt die Collection `stations`.
- Wer bestehende Sender ändert, braucht einen Eintrag in `STATION_CATALOG_MIGRATIONS` (`src/stations-store.js`, `src/station-catalog-migrations.js`).
- **Sender-Keys ändern sich nie**, sonst brechen Favoriten und Einstellungen.
- Bevorzugt werden https, die höchste Bitrate und URLs ohne Tokens.
- Ob ein Sender wirklich spielt, entscheidet `probeStreamAudio` (`src/lib/stream-audio-probe.js`). Er prüft echte MP3/AAC-Frames, nicht nur HTTP 200.
- „OmniFM Radio“ steht weder im Seed noch in der DB. Er wird beim Abruf je Server eingefügt (`src/services/omnifm-radio-*.js`).

### Ausgehende Anfragen
- Jede URL von Nutzern oder aus dem Katalog läuft durch `safeFetch` (`src/lib/safe-outbound-http.js`):
  - SSRF-Prüfung und DNS-Pinning je Hop
  - höchstens 3 Redirects, 10 s Timeout
  - private Adressen und Endungen (`.local`, `.lan`, …) gesperrt
  - Zugangsdaten werden beim Wechsel des Ursprungs entfernt
- `lenientHttpParser` ist nur für Stream-Abrufe erlaubt (#536). Neue Stream-Abrufer kommen in `STREAM_FETCHERS` (`test/stream-fetch-parser.test.js`).
- **Ausnahme Heimnetz (#599):** Mit `OMNIFM_RADIO_INTERNAL_URL` leitet `safeFetch` genau die Radio-Pfade des Bots (GET auf Now-Playing und `/listen/<station>/<datei>`) an die interne AzuraCast-Adresse um. Eine direkt eingetragene interne Adresse bleibt gesperrt.

### Deploy
- **systemd-Vorlagen** in `deploy/systemd/` (gerendert von `scripts/render-systemd-unit.sh`): `omnifm-backend`, `omnifm-frontend`, `omnifm-bot`, `omnifm-backend-fastapi` (Rückweg) und `omnifm-backup.service`/`.timer` (täglich etwa 04:15).
- **`start.sh`** installiert Node 22, MongoDB 8, FFmpeg und das Python-venv, erzeugt die `.env`-Dateien und schreibt die Units.
- **`update.sh`** zieht `main` (`git pull --ff-only`). Vorher sichert es Env-Dateien, Runtime-Daten und einen Mongo-Dump nach `.update-backups/`, danach startet es alles neu.
  - Weitere Optionen: `--doctor`, `--status [quick|health|local-logs|mongo|storage|backup]`, `--show-bots`, `--cleanup`, `--rollback`.
- **Konfiguration** liegt auf dem Server in `backend/.env`. Alle systemd-Units lesen sie als `EnvironmentFile`.
- **Bot-Logs** liegen in `logs/bot.log` (rotiert), nicht im journald.
- **Hinter einem Reverse Proxy** braucht es `TRUST_PROXY_HEADERS=1` und `TRUSTED_PROXY_IPS` (#484).
- **Staging** (`scripts/staging.sh`, `docs/staging.md`): eigener Worktree, eigene Ports 3100/8101/8102, eigene Datenbank, eigene Test-Bots, keine Alarme, Radio aus.

### Entscheidungen und warum

| Entscheidung | Grund |
| --- | --- |
| Nur noch Node, FastAPI raus (#291) | Ein Backend statt zwei. Die Entfernung kam bewusst spät, damit es zwei Wochen einen Rückweg gab. |
| #284 erst nach #291, gleicher Schlüssel | Sonst könnte FastAPI im Rückweg die Geheimnisse nicht lesen. |
| Nur MongoDB (#292) | Keine Store-Dateien, die zwischen Prozessen auseinanderlaufen. |
| Local first: lokaler Check ist das Tor | GitHub Actions kosteten Geld bzw. waren gesperrt. Workflows laufen nur von Hand (#263). **(unsicher, ob das bleibt, seit das Repo öffentlich ist; Frage an Fabian offen)** |
| Owner-Konsole schlägt `.env` bei Rechtstexten (#444) | Die Prod-`.env` enthält Installationsreste. Öffentliche Adressen nie aus der `.env` glauben. |
| Bot-Antworten privat, öffentlich nur Panels | Weniger Lärm in Kanälen. |
| `/report` zuerst privat ans Team | Öffentlich nur nach Team-Klick und Zustimmung. |
| Server entfernt OmniFM | DM an den Owner, Daten werden nach 30 Tagen gelöscht, Lizenzen bleiben. |
| Owner-Konsole nur Deutsch | Nur der Betreiber nutzt sie. Rechtstexte sind nur auf Deutsch verbindlich. |
| Sprachwahl: `?lang=` vor eigener Wahl vor Browser | Links lassen sich gezielt teilen. |
| Design bleibt | Die Effekte kosten kaum Leistung (gemessen in #501). |
| Keine SomaFM-Sender, keine vorgetäuschte Browser-Kennung | SomaFM sperrt bewusst. Die Sender sind ersetzt, die Keys gleich geblieben. |
| Werbung zählt nie als Song (#548) | Charts und Verlauf bleiben sauber. |
| Eigener Skill `omnifm-discord` | Fremde Discord-Skills waren zu allgemein und fehlerhaft. |
| Radio: AzuraCast auf dem OmniFM-Server | Frei, bringt Icecast, Liquidsoap, Auto-DJ, DJ-Zugänge und Now-Playing-API mit. AutoCue ist aus, weil es CPU kostet. |
| Radio: nur der Betreiber sendet, genau ein Sender | Kein Kunden-Streaming, kein „eigener Sender“-Paket. |
| Radio: Live-Weg Serato → BUTT statt Web DJ | Der Web DJ knackte (146 Sprünge in 21 s). |
| Radio: Ankündigung statt Umschalten | Niemand wird ungefragt umgeschaltet. |
| Radio: DMs an Server-Besitzer mit Schutz | Fabians Wunsch, trotz Spam-Risiko. Schutz: Abbestellen, 1 DM / 12 h, langsames Verteilen, Notbremse, Not-Aus, Opt-in als Rückfallebene. |
| Radio: interne URL statt Router-Freigabe (#599) | Am Server fehlt Hairpin-NAT. DNS-Tricks helfen nicht, weil `safeFetch` private Adressen sperrt. |
| Zod-Lücke im Discord-SDK akzeptiert | Es gibt keinen Fix, betroffen ist nur der eigene Browser-Tab. Steht begründet in der Baseline. |
| Node ≥ 22.23.4 | Wegen des undici-Fixes. |

### Bewusst NICHT
- **Kein Kunden-Streaming** und kein „eigener Sender“ als Paket.
- **Keine CI bei jedem PR.** Das war ein Codex-Vorschlag und wurde verworfen.
- **Kein Limit der Now-Playing-Warteschlange.** Erst ab etwa 200 Servern wieder ansehen.
- **Kein Kaufweg über die Website jetzt.** Erst wird auf den Discord-Shop gewartet.
- **Kein VAC Lite** für Serato. Die Lizenz erlaubt nur private Nutzung ohne Einnahmen.
- **Kein Light-Theme.** Website, Dashboard und Konsole sind nur dunkel.
- **FastAPI nicht produktiv betreiben.** In `backend/routers/admin_stations.py` gibt es eine bekannte SSRF-Lücke über Redirects.

---

## 3. Arbeitsweise

### Rollen
- **Fabian merged.** Sonst niemand, nie direkt auf `main` pushen.
- **Die KI** macht Issue, Branch, Code, lokalen Check, PR, Release-PR, Tag und Aufräumen.
- Antworten an Fabian auf Deutsch, per Du, kurz und ehrlich. Halbfertiges nie als „erledigt“ melden.

### Ablauf je Änderung
1. **Issue** mit Labels (`P0`–`P3`, `area:*`, Art) und Meilenstein.
2. **Branch** `feat|fix|chore|test|docs/<issue>-<kurzname>` vom aktuellen `main`, in einem eigenen Git-Worktree mit eigenem `npm ci` (keine Verknüpfungen von `node_modules`).
3. **Code** einfach und chirurgisch, nur was das Issue verlangt. Tests zuerst; jeder neue Test muss ohne den Fix scheitern (Gegenprobe).
4. **Lokaler Check**, beide Teile nacheinander, nie zwei Checks gleichzeitig:
   ```bash
   python scripts/local_check.py --only repository,node,backend
   python scripts/local_check.py --only frontend,extra
   ```
   Vor einem Release: `--all --fresh`.
5. **Unabhängige Prüfung** durch einen zweiten Agenten, der nur liest und frischen Kontext hat. Mindestens zwei Runden, bis kein should-fix mehr offen ist.
6. **PR** mit englischem Titel (Conventional Style). Der Text ist in der Praxis deutsch: Worum es geht, Was sich ändert, Geprüft (Check-Ergebnis mit SHA, Prüfrunden), Bewusst offen, Nach dem Merge, je Issue eine Zeile `Closes #N`.
   - Commits enden mit `Co-Authored-By: …`, PR-Texte mit „Generated with Claude Code“.
7. **Aufbauende PRs:** Nur einer je Stapel ist „ready“, der Rest bleibt Entwurf. Nach jedem Merge `main` in die übrigen Branches mergen und neu prüfen. **Kein Force-Push**: Er wird ohne Bestätigung am Bildschirm gesperrt, also mergen statt rebasen.
8. **Nach dem Merge:** Worktree und lokalen Branch aufräumen, Vault-Notiz nachziehen (Fabians Vault, siehe oben).

### Worker und Modelle
- Höchstens **2 Agenten gleichzeitig** (Stand 02.12.2026). Mehr nur auf ausdrückliche Ansage.
- Modelle sparsam wählen: Sonnet für Einfaches, Opus als Standard, Fable nur für schwere Logik.
- In jeden Worker-Auftrag gehören die passenden Skills, „nur im eigenen Worktree“, „kein `local_check.py`, kein Docker“ (das macht die Hauptsitzung) und „alle selbst gestarteten Server und Container am Ende beenden“.
- Ein Worker, der einen eigenen Mongo-Container startet, kann den lokalen Check der Hauptsitzung zum Hängen bringen. Checks nur laufen lassen, wenn kein Worker Docker nutzt.

### Skills (Claude Code)

| Skill | Wofür | Wo |
| --- | --- | --- |
| `omnifm-discord` | Repo-Regeln: Discord-UI, Sprachen, Commander/Worker, Outbound, Sender, Check-Fallen | `.claude/skills/omnifm-discord/SKILL.md` |
| `fabian-entwicklung` | Fabians Workflow für alle Repos | global `~/.claude/skills/`; Original in Fabians Vault |
| `karpathy-guidelines` | einfach und chirurgisch bleiben | global |
| `test-driven-development` | Tests zuerst, Gegenprobe | global |
| `systematic-debugging` | Fehlersuche mit Ursache und Beleg (z. B. #605) | global |
| `verification-before-completion` | erst belegen, dann „fertig“ sagen | global |
| `sharp-edges` | Webhooks, Spam-Schutz, Sicherheitskanten (#592, #594) | global |
| `supply-chain-risk-auditor` | Abhängigkeiten und Audit-Funde (#543) | global |
| `differential-review` / `semgrep` | Login, Zahlung, API | global |
| `impeccable`, `break-ui` | Dashboard- und Website-UI, Extremfälle (#593) | global |
| `mongodb-*`, `deprecation-and-migration` | Schema, Indizes, Migrationen | global |
| Marketing-Skills (`pricing`, `offers`, `churn-prevention`, `community-marketing`, `directory-submissions` …) | Vermarktung | separates Marketing-Projekt auf Fabians PC **(unsicher, ob für OmniFM schon genutzt)** |

### Plugins, MCP-Server und Werkzeuge
- **Claude Code** in der Desktop-App (Code-Tab), auf Windows. Arbeit in Worktrees unter `C:\Programmieren\OmniFM-<nr>`.
- **Plugins:**
  - `superpowers` (Skills für Planung und Tests)
  - `claude-code-mods` mit **blast-radius** (sperrt Force-Push und riskante Löschungen ohne Bestätigung am Bildschirm)
  - `savvy-flow`/`savvy-progress`
  - Codex-Plugin (`openai-codex`)
  - eigene Mod „Cockpit“ (zeigt Codex-Aufträge und -Kontingent)
- **MCP-Server, die für OmniFM benutzt wurden:**
  - **Claude in Chrome:** liest die Owner-Konsole in Fabians angemeldetem Chrome (z. B. `/api/owner/radio`). Funktioniert nur, wenn Chrome läuft und die Erweiterung verbunden ist.
  - **Eingebauter Browser** der Desktop-App: öffentliche Seiten. Für die Owner-Konsole muss Fabian sich dort selbst anmelden.
  - **Session-/PR-Werkzeuge der App** (`ccd_*`): PR-Status, Aufgabenliste.
  - **Desktop-Steuerung (Computer Use):** war in der OmniFM-Sitzung nicht verfügbar. Serato wurde deshalb über Windows-Einstellungen per Skript statt per Klick eingerichtet.
- **Werkzeuge auf dem Entwicklungs-PC:**
  - `gh` CLI (Issues, PRs, Releases)
  - Docker Desktop (MongoDB für den Check)
  - gitleaks, Python 3.12, Git for Windows (Git Bash)
  - ffmpeg (Hörtests, Pegel- und Knackser-Messung)
  - curl (Health und Now-Playing prüfen)
- **Radio-Studio auf Fabians PC:** Serato DJ Pro 5.1, BUTT 1.47 (`butt-client` für Steuerbefehle), VB-Cable.

---

## 4. Codex

**Kurz:** Für OmniFM hat Codex **nur geprüft, nie gebaut und nie gestaltet.** Design-Aufgaben an Codex gab es bei OmniFM nicht. Bild- und Design-Arbeit mit Codex gab es nur in einem anderen Projekt (Lionsquad).

### Was Codex gemacht hat
- **11.11.2026, Komplettprüfung:** 3 Codex-Läufe, nur lesend, danach von Claude gegengeprüft. Daraus entstanden die Issues #520–#535 und die Meilensteine M24–M27.
  - Der Vorschlag „CI bei jedem PR“ wurde bewusst nicht übernommen.
- **PR-Prüfungen bis 12.11.:**
  - #520: 2 Runden, die Befunde wurden behoben.
  - #521: OK.
  - #536 und #539: geprüft.
  - #548 / PR #551: 5 Runden, die letzte OK.

### Wie
- **Befehl:**
  ```
  node "$CODEX" adversarial-review --wait --base main "Issue #<nr>: <Ziel>. Prüfe Logikfehler, Randfälle, fehlende Tests, Sicherheit."
  ```
  Alternativ `codex exec --sandbox read-only … < NUL` mit Prompt-Datei, **nie mit offenem stdin** (der Prozess hängt sonst).
- **Regeln:**
  - eine Prüfung je PR, Doku- und Versions-PRs ohne Codex;
  - Befunde bewerten statt blind übernehmen;
  - im PR unter „Geprüft“ bzw. „Nicht geprüft“ vermerken.
- **Windows-Fallen:** In `~/.codex/config.toml` braucht es `[windows] sandbox = "unelevated"`. Verwaiste `app-server-broker.mjs`-Prozesse sperren Worktrees.
- Die automatische Codex-Prüfung nach jeder Antwort ist aus: zu langsam (bis 15 Min.) und zu teuer im Kontingent.

### Was gut lief und was nachgearbeitet werden musste
- **Gut:** Die Komplettprüfung brachte echte Funde, die sauber in Issues mündeten.
- **Grenzen:** Große Diffs (etwa 150k Tokens) sprengen das Kontingent. Kleine Diffs an Codex, große an einen Claude-Prüfer.
- **Seit 12.11. abends ist das Codex-Guthaben leer.** Seitdem prüft ein **unabhängiger Claude-Prüfer** (Opus, nur lesend, frischer Kontext, gleicher Auftrag).
  - Er fand echte Fehler, z. B. #524 (Backup-Dienst steht auf `activating`), #550 (Marke trotz gescheitertem Webhook), #523 (Umgehung über die Server-ID im Body), die Zustandsmaschine in #592 und `//host` im Pfad in #600.
- Die Codex-Reviews auf #619–#621 sind am Nutzungslimit gescheitert.
- Das Codex-Konto läuft voraussichtlich im Jänner 2027 aus **(unsicher, ob es ersetzt wird)**.

---

## 5. Design

Es gibt **kein zentrales Token-System** für Website und Dashboard. Die Werte unten sind aus dem Code gelesen. Das Designbild heißt „Broadcast Studio“ (README) bzw. „Obsidian Signal Broadcast“ (`frontend/src/index.css`).

### Markenfarben (`frontend/src/lib/brandAssets.js` → `BRAND_PALETTE`)

| Name | Hex |
| --- | --- |
| Obsidian (Hintergrund) | `#08090d` |
| Surface | `#0e111a` |
| Signal Orange (Hauptakzent) | `#ff6b00` |
| Live Red | `#ff2a5f` |
| Cyber Cyan | `#00e5ff` |
| Text | `#f3f4f8` |
| Muted | `#94a3b8` |

### Owner-Konsole (`frontend/src/index.css`, `.oa-root`)
- **Flächen:** `--oa-bg #08090d`, `--oa-surface #0e111a`, `-2 #151926`, `-3 #1c2235`
- **Rahmen:** `--oa-border #1b2133`, `--oa-border-active #2a3450`
- **Akzente:** `--oa-orange #ff6b00`, `--oa-cyan #00e5ff`, `--oa-red #ff2a5f`, `--oa-green #10b981`, `--oa-amber #f59e0b`, `--oa-indigo #5865f2`
- **Text:** `--oa-text #f3f4f8`, `--oa-text-2 #94a3b8`, `--oa-text-3 #8190a8`
- **Pills:** grün `#4ade80`, rot `#ff8fab`, amber `#fbbf24`, orange `#ffb27a`, cyan `#7ff0ff`
- **Primärknopf:** Verlauf 135° Orange → Rot, Schrift `#0b0b0f`

### Website und Dashboard
- Body `#050505`, `theme-color #050505`. Gestylt wird mit Inline-Styles und `<style>`-Strings je Komponente.
- Häufige Werte:
  - Rahmen `1px solid #1A1A2E`
  - gedämpfter Text `#8e8e97`
  - Flächen `#0A0A0A`
  - heller Text `#A1A1AA` / `#D4D4D8`
- Statusfarben: `#10B981` (ok), `#EF4444` (Fehler), `#F59E0B` (Warnung), `#A78BFA` (lila Akzent).
- Discord Activity (`src/activity/activity.css`): `--act-bg #050505`, `--act-card #0f1117`, `--act-line #1f2433`, `--act-accent #00e5ff`.

### Planfarben (inkonsistent, bekannt)
- Bot und Website (`src/bot/brand-embed.js` → `tierColor`): Free Cyan, Pro Orange, Ultimate Rot.
- Owner-Konsole (`frontend/src/components/owner/ownerUi.js` → `PLAN_COLORS`): Free `#64748b`, Pro `#00e5ff`, Ultimate `#ff6b00`.
- Das sollte vereinheitlicht werden. Es gibt noch kein Issue dafür.

### Schriften (selbst gehostet, `frontend/public/assets/fonts/`, OFL, #467)
- **Syne** 600–800 für Überschriften
- **DM Sans** 300–700 für Fließtext
- **JetBrains Mono** 400–700 für Labels und Code
- **Outfit** 300–700 als Fallback
- `@font-face` und Preload (DM Sans, Syne) stehen in `frontend/index.html`. Die Share-Karten (Canvas) nutzen `assets/fonts/Outfit-*.ttf`.

### Abstände, Rundungen, Schatten (es gibt keine Skala, nur übliche Werte)
- **Abstände (`gap`):** meist 4 / 6 / 8 / 10 / 12 / 14 / 16 px. Container `max-width 1200px`, Padding 24px, unter 768px 16px.
- **Rundungen:**
  - Karten 14px (Glass), Konsolen-Karte `.oa-card` 16px, Login-Karte 20px
  - Inputs und Knöpfe 12px (Höhe 46px)
  - Pills 999px, häufig auch 8 / 10px
- **Schatten:**
  - Hover `0 10px 24px rgba(0,0,0,.25)` (`.ui-lift`) bzw. `0 12px 30px rgba(0,0,0,.35)`
  - Login `0 30px 80px rgba(0,0,0,.5)`
  - CTA-Glow `0 14px 34px rgba(255,107,0,.35)`
- **Glass:** Hintergrund `rgba(255,255,255,.02)`, Rahmen `rgba(255,255,255,.06)`, `backdrop-filter: blur(12px)`.

### Animationen
- **Standard:**
  - `0.2s ease` für Hover und Übergänge, Lift `translateY(-2px)`
  - Navigation 0.18s, Knöpfe 0.15s
  - `.oa-fade`: 0.4s ease, 10px nach oben eingeblendet
- **Hero:** `hero-fade-in` 0.6s ease-out, gestaffelt 0 / 0.1 / 0.2 / 0.3 s.
- **Dauerschleifen:** On-Air-Puls 1.8s, Equalizer 1s ease-in-out, Glow 7s / 9s.
- **Tour und Demo-Zeiger:** `cubic-bezier(.4,.1,.2,1)`.
- **Reduced Motion wird nur teilweise beachtet:** ja in `DashboardTour.js`, `demo/DemoScene.js` und `lib/seasonSite.js`, nein bei Hero, Equalizer und Puls. Offene Baustelle, kein Issue.
- **Saison-Deko:** an Karten gebunden, hinter dem Inhalt, mit viel Zufall. Prüfen bei 390 / 1440 / 2560 px.

### Hell und dunkel
Es gibt nur ein dunkles Theme, kein `prefers-color-scheme`. Helle Varianten gibt es nur als Logo-Dateien.

### Logos und Vorlagen
- **`frontend/public/brand/`:**
  - `omnifm-mark.svg` (Master: Unendlichkeitszeichen + Schallwelle)
  - Mark-PNGs (transparent, weiß, schwarz, auf dunkel, auf hell)
  - Wortmarke in 4 Varianten
  - Banner (dunkel, hell, transparent)
  - Discord-Avatar, Favicons, App-Icons (192, maskable 192/512), Sponsor-Badge
- **Katalog** in `BRAND-ASSETS.md` und `frontend/src/lib/brandAssets.js`, öffentlich unter `/brand`.
- **Bot-Avatare** (1024 × 1024) in `docs/brand-assets/bots/`: `commander-dj.png` (Orange), `worker-cyan|orange|red.png`.
- **App-Emojis** in `assets/discord-emojis/` (128 × 128, Präfix `omnifm`, Generator `scripts/generate-app-emojis.py`, abschaltbar mit `OMNIFM_APP_EMOJIS=0`).
- Der **Schriftzug** gilt als Logo (hell und dunkel).

### Discord-Nachrichten (`docs/discord-design.md`, `src/discord/ui/`)
- **Nur über die Bausteine bauen:** `panel`, `notice(info|success|warning|error|premium)`, `list`, `confirm`, `section`, `text`, `field`, `statusLine`, `separator`, `reply` (privat, Standard), `message` (öffentlich), `icon`.
- Components V2 mit Akzentfarbe. Unten steht immer die Markenzeile „OmniFM · vX · commit · …“ (`brandLine`). Eine V2-Nachricht wird nie per `update()` wieder zum Embed.
- **Farben** (`tokens.js`, `brand-embed.js`): brand `0xFF6B00`, live `0xFF2A5F`, info `0x00E5FF`, success `0x10B981`, warning `0xF59E0B`, error `0xEF4444`, neutral `0x64748B`, dark `0x0A0C12`.
- **Grenzen** (`DISCORD_LIMITS`): 40 Komponenten, 4000 Zeichen, 5 Knöpfe je Reihe, 25 Auswahl-Optionen, Knopf-Text 80 Zeichen.
  - Jede Nachricht braucht einen Test mit `checkDiscordLimits` und Worst-Case-Daten (lange Namen, Emoji, viele Einträge).
- **Ton:** kurz, per Du. Ein Satz „was los ist“, einer „was tun“.
- **Erwähnungen** nur über `allowed_mentions`, nie @everyone. Nutzertexte (DJ-Name, Titel, Servername) werden maskiert, Links darin entschärft.
- Ältere Stellen mit Hand-Embeds (`server-commands.js`, `runtime-failback.js`) beim Anfassen auf die Bausteine umziehen.

---

## 6. Eigenheiten

### Entwicklungs-PC (Windows 11)
- **Repo:** `C:\Programmieren\OmniFM`. Arbeit in Worktrees `C:\Programmieren\OmniFM-<nr>`.
- **Node:** `~/.local-toolchain/node-v22.23.5-win-x64`. Das System-Node ist eine andere Version, deshalb in Git Bash erst `export PATH="/c/Users/<user>/.local-toolchain/node-v22.23.5-win-x64:$PATH"`.
- **Lokaler Check:** `~/.local-ci/OmniFM/venv/Scripts/python.exe scripts/local_check.py --only …`
  - Ports: API 18001, MongoDB 27019 (Container `omnifm-local-check-mongo`).
  - Ergebnisse in `.local-testing/`.
  - Dauer: etwa 3–5 min je Gruppe.
- **Fallen beim Check:**
  - nie zwei Checks parallel
  - `MSYS_NO_PATHCONV` nicht setzen
  - nach einem Abbruch `docker rm -f omnifm-local-check-mongo` und übrig gebliebene `local_check.py`-Prozesse beenden
  - `ENOTEMPTY` → einfach wiederholen
  - übrig gebliebene vite/serve-Prozesse lassen `npm ci` mit EPERM scheitern
- **Docker Desktop** startet nach einem Neustart des PCs nicht von selbst. Hängen `.sock.stale`-Dateien: Prozesse beenden, `wsl --shutdown`, Ordner `run`/`docker-secrets-engine` umbenennen.
- **Texte mit Umlauten und Sonderzeichen** (PR- und Issue-Texte, Python-Patches) nie per Bash-Heredoc übergeben, das bricht ab oder verstümmelt Zeichen. Stattdessen in eine Datei schreiben und mit `gh … --body-file` übergeben.
- **`set -o pipefail` + `… | grep -q`** ergibt Exit 141 (SIGPIPE) und damit falsche Ergebnisse (#604). `grep … >/dev/null` nehmen, ein Wächter-Test prüft das.
- **Wenn Fabian spielt** (`cod.exe` läuft): keine Fenster öffnen, kein Lighthouse, wenig Last. Vorher `tasklist` prüfen.
- **Langer Pfad beim Löschen** von Worktrees: `git worktree prune` + `Remove-Item -LiteralPath '\\?\C:\…'`.

### Nextcloud
Fabians Obsidian-Vault (Projektstand, Entscheidungen, Log) liegt in Nextcloud. Nextcloud hat Dateiversionen. Im Vault nie etwas löschen, umbenennen oder überschreiben, ohne zu fragen, nichts in `.obsidian/` ändern und keine Geheimnisse eintragen.

### Server
- **Produktion** läuft in einem Linux-Container im Heimnetz von IT-Tabelander, mit Reverse Proxy davor (Nginx Proxy Manager).
  - Pfad `/opt/omnifm`.
  - Dienste `omnifm-backend`, `omnifm-frontend`, `omnifm-bot`.
- **Kein Hairpin-NAT:** Der Server erreicht seine eigene öffentliche Adresse nicht. Das Cockpit zeigt deshalb dauerhaft „Website: erreicht sich nicht selbst“. Für AzuraCast gibt es deshalb `OMNIFM_RADIO_INTERNAL_URL`.
- **Health von außen:** `GET /api/health` liefert `release.commit`, `bots` und `readyBots`. Das prüft, ob ein Update angekommen ist.
- **Gesund nach einem Update:** Bei den Workern steht im `logs/bot.log` „Stelle N Verbindung(en) wieder her“, nicht „Kein gespeicherter State“.
- **Backups:** `omnifm-backup.timer` täglich. Eine Kopie außer Haus fehlt (#622). **(unsicher, ob es am Host ein weiteres Backup gibt; am 26.11. war dort keins eingerichtet.)**

### AzuraCast (OmniFM Radio)
- Läuft per Docker auf dem OmniFM-Server.
  - Station `omnifm_radio`, Mount `/radio.mp3`, 320 kbit/s, Live-Eingang über BUTT (Icecast).
  - Öffentlich unter `radio.omnifm.xyz`.
  - Im Container heißt das DB-Programm `mariadb`. CLI über `./docker.sh cli …`.
- **Der Auto-DJ spielt nur den Platzhalter „AzuraCast is Live!“**, weil der Musikordner „Rotation“ leer ist.
- Der Webhook von AzuraCast an OmniFM ist aus. Es fehlt Hairpin-NAT, und lokale Webhook-Adressen in AzuraCast freizuschalten ist nicht gewollt. Die Erkennung läuft über die Abfrage alle 30 s.

### Radio-Studio (Fabians PC)
- **Kette:** Serato DJ Pro → (Windows-App-Umleitung auf „CABLE Input“) → VB-Cable → BUTT → AzuraCast (MP3 320k).
- **Dateien:**
  - BUTT-Konfiguration in `%APPDATA%\buttrc`, die Mischpult-Variante in `%LOCALAPPDATA%\butt\buttrc-mischpult`.
  - Skripte in `%LOCALAPPDATA%\butt\`:
    - `OmniFM-LIVE.cmd`, `OmniFM-LIVE-Mischpult.cmd`, `OmniFM-LIVE-beenden.cmd`
    - `serato-umleitung.ps1` (stellt die Umleitung wieder her, `-Clear` macht sie rückgängig)
    - `hoertest.sh`
- **Desktop-Verknüpfungen:** „OmniFM LIVE (Serato)“, „OmniFM LIVE (Mischpult)“, „OmniFM LIVE beenden“.
- **Beenden** geht über `butt-client -d` und `-q`. `taskkill` reicht während einer Sendung nicht, weil BUTT nachfragt.
- **Hörtest am 25.11.:** keine Aussetzer, keine Knackser. Der Serato-Master war zu heiß (+0,7 dBFS true peak) und sollte etwa 3 dB leiser.
- Was Serato abspielt, geht nur auf Sendung, solange BUTT läuft.

### Testserver
- Fabians eigener Discord-Server. Seine ID muss in `OMNIFM_RADIO_TEST_GUILD_IDS` stehen (am 26.11. leer).
- Auf den Lionsquad-Servern laufen mehrere OmniFM-Bots, sie dienen als Alltagstest.
- Testgeräte sind nicht dokumentiert **(unsicher)**.

### Release
1. `node scripts/release.mjs notes` / `next`
2. Release-Branch, `node scripts/release.mjs prepare x.y.z`
3. CHANGELOG von Hand, deutsch:
   - Kopf `## x.y.z – JJJJ-MM-TT`
   - kurzer Absatz
   - Abschnitte `### Neu`, `### Verbessert`, `### Behoben`, `### Intern`
   - Spiegelstriche mit **fettem Stichwort** und `(#N)`
4. Check mit `--all --fresh`, PR, Fabian merged.
5. `node scripts/release.mjs tag` setzt den Tag, pusht ihn und legt das GitHub-Release an.
   - Wurde nach dem Release-PR noch etwas anderes gemergt, den Tag von Hand auf den Release-Merge setzen (`git tag -a vX <sha>`, `git push origin vX`, `gh release create`). So war es bei v3.21.0.
6. Live geht es erst, wenn Fabian auf dem Server `./update.sh` ausführt. Danach `/api/health` und das Log prüfen.

- **Achtung (unsicher, aus dem Code abgeleitet):** `release.mjs` liest nur „Merge pull request #N“-Commits. Seit dem 07.12. wird per Squash gemergt, diese PRs fehlen dann in `notes` und `next`. Vor dem nächsten Release prüfen.

### GitHub
- Workflows laufen nur per `workflow_dispatch`. PRs zeigen deshalb keine Checks, Gate ist der lokale Check.
- Dependabot läuft montags, gruppiert (npm-runtime-minor, frontend-minor, pip-backend, github-actions). Mehrere Dependabot-PRs am besten in einem Sammel-Branch gemeinsam prüfen.
- Dependabot-**Alerts** sind aus (#535), nur Fabian kann sie einschalten.
- **Fremde PRs:** Minuten nach neuen öffentlichen Issues reichen KI-Konten PRs ein.
  - #606 wurde am 26.11. ungeprüft mitgemergt. Er war harmlos, aber ein ungetesteter Teil-Fix und ist inzwischen ersetzt.
  - Regel: Vor jeder Merge-Runde `gh pr list` prüfen, fremde PRs (Autor ≠ `Tabsi1998`) ausdrücklich nennen und Fabian nur die eigenen Nummern zum Mergen geben.

---

## 7. Offene Punkte

### Offene PRs (am 08.12. aus anderen Sitzungen)

| PR | Schließt | Inhalt |
| --- | --- | --- |
| #619 | #618 | Sicherheits-Updates (ws, cross-spawn, minimatch, glob). `tar` 8 über ein eigenes Paket `vendor/node-pre-gyp-tar`, damit `@discordjs/opus` sein Binary weiter entpackt. |
| #620 | #525 | Fristen für Update-Backups, Abschnitt „Sicherungskopien“ in der Datenschutzerklärung (9 Sprachen). Fabian hat am 08.12. Fristen 14 T / 8 W / 6 M entschieden. |
| #621 | #608 | Restfenster beim Herunterfahren geschlossen, hängende Voice-Verbindungen werden nach 3 Neuaufbauten in 10 min geparkt, höchstens 3 Neuaufbauten je Tick. Nicht gegen echtes Discord getestet. |

### Bekannte Fehler und Lücken
- **#603:** Beim Radio-Live-Test am 26.11. kam nichts in Discord an. Die Erkennung selbst klappte, das Log zeigt „Live gestartet (poll)“.
  - Die Ankündigung und die DM fehlten, weil `OMNIFM_RADIO_TEST_GUILD_IDS` leer war.
  - Ob die Betreiber-Meldung im Alarm-Kanal ankam, ist ungeklärt.
- **#573:** Die DNS-Auflösung in `safeFetch` hat keine Zeitgrenze. Ein hängender Nameserver blockiert den libuv-Threadpool.
- **Release-Skript und Squash-Merges:** siehe Abschnitt 6 **(unsicher)**.
- **Planfarben** zwischen Bot/Website und Owner-Konsole sind uneinheitlich (Abschnitt 5).
- **Reduced Motion** wird bei Hero, Equalizer und Puls nicht beachtet.
- **Veraltete Texte:**
  - `backend/README.md` nennt FastAPI noch „produktiv“.
  - Der Kommentar in `.github/workflows/ci.yml` nennt „FastAPI :8001“.
  - In `.env.example` sind die Kommentare teils noch mit ae/oe/ue geschrieben (nicht geprüft).
- **#291:** Solange es nicht erledigt ist, liegt im FastAPI-Rückweg eine SSRF-Lücke über Redirects (`backend/routers/admin_stations.py`).

### Unfertig
- **OmniFM Radio:**
  - #595 LIVE-Abzeichen und „Nächste Sendung“
  - #596 Charts, Website-Logo, Share-Seite, Plan-Texte und Wochen-Rückblick (Voraussetzung für den öffentlichen Start)
  - Musik für den Auto-DJ
  - BUTT schickt keine Titel, beim Live-Start zeigt AzuraCast deshalb den letzten Auto-DJ-Titel
- **#291 → #284 → M26 (#526 Kaufweg, #527 Kennzahlen):** Ein Zahlungs-Webhook-Geheimnis erst speichern, wenn #284 drin ist.
- **#622:** Backup-Kopie außer Haus (Proxmox Backup Server).
- **#534:** Branches aufräumen. Remote gibt es neben `main` und den PR-Branches noch `chore/node-only` und `feat/encrypted-secrets`, beide werden für #291/#284 gebraucht.
- **Warten auf andere:**
  - #433: echte Discord-Clips, Fabian filmt nach Drehbuch, Ablage `C:\Programmieren\OmniFM-Aufnahmen\`.
  - #308: Discord Activity, wartet auf Discord.
  - #492: Server-Logs auswerten, Fabian liefert die Logs.

### Ideen
- Senden direkt aus Discord auf OmniFM Radio: Der Commander hört einem Sprachkanal zu und schickt das an den Live-Eingang. Nur ausdrücklich freigegebene Personen werden übertragen.
- **Radio-Profi-Ausbau:** mAirList/RadioDJ statt BUTT, Stereo Tool als Sound-Prozessor, Jingle-Paket.
- **Opt-in für Radio-DMs:** ein eigener Weg zum Anmelden (Dashboard-Schalter). Heute geht das nur über „Wieder abonnieren“.
- **Ankündigung schneller verteilen:** Bei 1000 Servern dauert es mit 1,5 s Abstand etwa 25 min.
- **Lizenz-Codes** über einen Merchant of Record (Lemon Squeezy/Paddle) verkaufen. Das war eine Audit-Empfehlung; entschieden ist vorerst, auf den Discord-Shop zu warten.
- OmniFM in Bot-Verzeichnissen eintragen.

### Nächste Schritte (Vorschlag)
1. #619, #620 und #621 prüfen lassen, Fabian merged, `./update.sh`, danach Health und Log prüfen.
2. Mit gesetzter Test-Server-ID den Radio-Live-Test wiederholen (#603).
3. Das Release-Skript auf Squash-Merges prüfen, dann ein Release `3.22.0` mit allem seit v3.21.0.
4. #573 (DNS-Zeitgrenze).
5. #291 neu aufsetzen, danach #284.
6. #595 und #596, sobald die Musikrechte geklärt sind.

---

## 8. Was nur Fabian tun oder entscheiden kann

### Merges und Entscheidungen
- **Jeder Merge.** Nur die eigenen PR-Nummern, keine fremden.
- **Kaufweg (#526):** entschieden „auf den Discord-Shop warten“. Den Discord-Shop und die Verifizierung freischalten, sobald es etwa 75 Server sind.
- **CI bei jedem PR,** jetzt wo das Repo öffentlich ist? Die Frage ist offen.
- **Freigaben für Löschungen:** Branches, AzuraCast, Downloads, Käufe, neue Konten.

### Recht
- **Musikrechte für OmniFM Radio:** AKM/austro mechana und LSG, Webradio-Tarif. Bis dahin bleibt der Sender versteckt.
- Impressum bzw. Offenlegung für das Radio, Meldepflicht bei der KommAustria klären.
- **Datenschutzerklärung juristisch prüfen:**
  - der Abschnitt zu den Radio-DMs (Rechtsgrundlage berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO);
  - nach #620 auch der Abschnitt „Sicherungskopien“.

### Server
- **`./update.sh` ausführen.** Live geht nichts ohne Fabian.
- **In `backend/.env` eintragen:**
  - `OMNIFM_RADIO_TEST_GUILD_IDS` (eigene Server-ID)
  - `CUSTOM_STATION_TEST_BLOCKED_HOSTS` (eigene öffentliche IP)
  - hinter dem Proxy `TRUST_PROXY_HEADERS=1` und `TRUSTED_PROXY_IPS`
- **Den Owner-Token neu erzeugen.** Er stand am 26.11. in einem Chat:
  ```bash
  cd /opt/omnifm && sed -i '/^API_ADMIN_TOKEN=/d' backend/.env && ./start.sh
  ```
- **Backups:** Backup außer Haus (#622) und den Backup-Server am Host wieder in Betrieb nehmen.
- **Logs für #492 liefern.**

### GitHub und Konten
- Dependabot-Alerts einschalten (#535).
- Codex- und Claude-Kontingente, Abos, Käufe.
- Sitemap in der Search Console neu einreichen.

### Radio und Studio
- Musik in AzuraCast → Medien → „Rotation“ hochladen.
- Den Serato-Master um etwa 3 dB senken.
- Live gehen und Hörtests machen.
- Passwörter (AzuraCast, DJ-Zugang) gehören in den Passwortmanager, nie in Repo oder Vault.

### Owner-Konsole und Discord
- Status-Post-Kanal setzen, Partner-Logo hochladen, Meldungen-Kanal prüfen.
- Clips für #433 filmen.
- Lionsquad: Sender im Dashboard zuweisen, Worker einladen.
- Sponsoring OmniFM → Lionsquad: Das ist ein In-sich-Geschäft, ein anderes Vorstandsmitglied soll unterschreiben.

### Wie Fabian zusammenarbeiten will
- Deutsch, per Du, direkt und ehrlich. Wenn er falschliegt, das klar sagen.
- Erst kurz sagen, was passiert, dann machen. Nicht wegen jeder Kleinigkeit warten.
- Fragen gebündelt stellen, mit Empfehlung.
- Anleitungen als Klickschritte oder fertige Befehle zum Kopieren.
- Nach jeder Sitzung den Projektstand im Vault nachziehen (Stand, Nächste Schritte, Log).
