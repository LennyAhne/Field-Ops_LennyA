# FIELD OPS V1.3.0

Statische Outdoor-PWA: https://lennyahne.github.io/Field-Ops_LennyA/

## Bedienung

- **TRACKING** ersetzt COMMS. START fragt GPS und Bewegungssensoren an. PAUSE unterbricht, RESUME setzt mit einem neuen Routensegment fort. STOP & SAVE speichert die Tour lokal. SAVED TOURS öffnet Details und den Vergleich zweier Touren. GPX/CSV exportieren die ausgewählte oder aktive Tour.
- **STRIDE** legt die geschätzte Schrittlänge fest. AUTO PAUSE unterdrückt Routenfortschritt bei geschätztem Stillstand; Ruhezeit wird weiter ausgewiesen. Schritte sind Distanz geteilt durch Schrittlänge, keine gezählten Schritte. Aktivität ist eine Geschwindigkeitsklassifikation.
- **RETRACE** führt in umgekehrter Reihenfolge durch gespeicherte GPS-Punkte, mit Distanz und geografischer Peilung. Die Anzeige prüft keine Wege oder Hindernisse. ETA zu einem ausgewählten Wegpunkt verwendet Luftlinie und das Ø Tempo der aktiven Tour, sonst gültiges aktuelles GPS-Tempo. Fehlt beides, erscheint ausdrücklich **ANNAHME · 5 km/h**, auch ohne Tour. Format hh:mm:ss, keine Wegführung. Ohne frischen/gültigen GPS-Fix oder bei mehr als 50 m Unsicherheit bleibt ETA nicht verfügbar.
- **DATA → ENVIRONMENT** benötigt eine separate Zustimmung zur Übertragung der auf drei Dezimalstellen gerundeten GPS-Koordinaten an Open-Meteo. Aktualisierung manuell, alle fünf Minuten online bei frischem GPS und bei Wiederherstellung der Verbindung. Widerruf stoppt weitere Anfragen. Offline oder nach Fehlern bleiben die letzten Werte ausdrücklich als veraltet sichtbar.
- **TOOLS → SYSTEM SETTINGS → APP LANDSCAPE** dreht die App intern, wenn das Display im Hochformat bleibt. STEALTH dimmt die Darstellung softwareseitig auf 25 %, ohne die Systemhelligkeit zu verändern.
- Entsperren: zwei Sekunden halten. Loslassen, Wegbewegen, Pointer-Abbruch, Fensterwechsel oder Ausblenden brechen das Halten ab. Eingabefelder bleiben auswählbar.

## Messwerte und Grenzen

GPS-Punkte mit mehr als 50 m horizontaler Unsicherheit sowie unplausible Sprünge werden verworfen. Höhenwerte werden nur bei verfügbarer vertikaler Unsicherheit bis 30 m verwendet. Auf-/Abstieg verwendet einen 3-m-Filter. GPS-Streuung und Gelände können trotzdem erhebliche Fehler erzeugen. Lücken über 30 Sekunden, manuelle Pausen und App-Wechsel werden nicht mit einer erfundenen Route verbunden. „—“ bedeutet nicht verfügbar. Gyro: Geräteachsen X/Y/Z in °/s; Pitch/Roll in °, ACCEL als Betrag in g ohne Gravitation. **G-FORCE** enthält Gravitation (Ruhe etwa 1 g), **IMPACT** nutzt ausschließlich `DeviceMotionEvent.acceleration` ohne Gravitation (Ruhe etwa 0 g). Fehlt ein Kanal, steht dort —; es gibt keine Ersatzwerte aus dem anderen Kanal. Sonnenauf-/untergang wird lokal angenähert; Anzeige in der Gerätezeitzone, ohne lokalen Horizont/Gelände.

Wetter: Open-Meteo Best Match, regionale Modellwerte mit je nach Modell unterschiedlicher Kilometer-Auflösung, keine punktgenaue Windmessung. Wind in 10 m Höhe. Mit gültigem Gerätekompass bleibt die Blickrichtung (Oberkante der Anzeige) oben. Der Windpfeil kommt aus der meteorologischen **VON**-Richtung und zeigt zur Mitte. Ohne gültigen Kompass gilt ausdrücklich Norden oben. Handy möglichst flach halten; magnetischer und geografischer Norden können abweichen. Sichtweite stammt, wenn verfügbar, aus dem letzten stündlichen Modellwert und erhält eine eigene Zeitangabe. Quelle/Lizenz: [Open-Meteo](https://open-meteo.com/), CC BY 4.0; [API-Dokumentation](https://open-meteo.com/en/docs).

**iOS:** Hintergrund-GPS und Messungen bei gesperrtem Bildschirm sind im Browser nicht zuverlässig verfügbar. App offen halten. Physisches iPhone SE, Safari/iOS, reale Sensorpräzision, Akkuverbrauch und längere Feldtouren müssen am Gerät geprüft werden. Automatisierte Chromium-Tests mit simulierten Eingaben ersetzen diese Prüfung nicht. Ohne GPS-Fix, Sensorfreigabe oder unterstützte API werden keine Werte erfunden.

## Speicherung und Update

Die V1-Datenbank `fieldops-se2-v1` (Version 1) und vorhandene Karten, Missionen, Medien, Wegpunkte und Einstellungen bleiben erhalten. Neue Touren liegen separat unter `tracking-v2`, Wetter unter `weather-v2`. Das bestehende JSON-Backupformat 1 bleibt kompatibel und enthält zusätzlich `trackingV2`. Alte Backups ohne dieses Feld bleiben importierbar. Regelmäßig außerhalb der App exportieren; Browserdaten können vom Betriebssystem gelöscht werden. Speicherfehler werden angezeigt, die Tour bleibt zum Export im Arbeitsspeicher.

Die V1.1-Rückfallversion liegt auf `backup/v1.1.0-before-v1.2` (Commit `f5229665ace6eae93d17dd82fd64946850dc5fa5`). V1.2.3 ist auf `backup/v1.2.3-before-v1.3` (Commit `711f18b4353959805168428182cc61f05f4adbd2`) gesichert. Der Service Worker `v1.3.0` lädt die vollständige Assetliste mit einem Installationsvorgang. Ein fehlgeschlagenes Asset verhindert die Aktivierung. Updates warten auf das Schließen bestehender App-Fenster, damit keine Versionen gemischt werden. Nach einem Update alle FIELD-OPS-Fenster und die installierte PWA schließen und erneut öffnen.

## Entwicklung und Tests

Keine Build-Abhängigkeiten für die App. Über localhost/HTTPS bereitstellen; nicht als `file://` öffnen.

```sh
npm test
```

Browserintegration mit Node.js und Playwright 1.62.1 sowie installiertem Microsoft Edge:

```sh
npm ci
npm run test:browser
npm run test:sensors
npm run test:v13
```

Alternativer installierter Kanal über `FIELD_OPS_BROWSER=chrome`, mit Playwright gebündeltes Chromium über `FIELD_OPS_BROWSER=chromium` nach `npx playwright install chromium`, oder eigener Browserpfad über `FIELD_OPS_EXECUTABLE`. GitHub Actions führt alle vier Testsuiten unter Linux/Chromium aus. Die Tests öffnen einen lokalen Testserver und ein isoliertes Browserprofil; GPS, Bewegungs-/Kompassereignisse und Wetterantworten werden ausdrücklich simuliert. Sie prüfen Touren, Export, alte Datenbankinhalte, Missions-Checkliste, Kartenbedienung, Wetterfreigabe/Widerruf, Fünf-Minuten-Timer, Windkonvention, Haltegesten, Dimmung, Rotation sowie Offline-Neuladen. Es erfolgt keine externe Wetteranfrage im Test.

## V1.2.1: flüssige Sensor Matrix

HEADING, Himmelsrichtung, Neigung und Beschleunigung werden beim nächsten sichtbaren Animationsframe nach einem Sensorereignis aktualisiert, unabhängig von GPS und dem 700-ms-Statustimer. GPS aktualisiert nur betroffene Textfelder; die DATA-Seite und ihr Diagramm werden dabei nicht neu aufgebaut. Der zusätzliche Test `npm run test:sensors` prüft Richtungswechsel einschließlich 359°/0°, Beschleunigung ohne Statustimer sowie unveränderte Seitenelemente bei GPS-Updates. Die tatsächlich verfügbare Sensorfrequenz hängt weiterhin vom Gerät und Browser ab.

## V1.2.2: Sensorfreigaben

Erneutes Aktivieren bereits freigegebener Sensoren erzeugt keine falsche Verweigerungsmeldung und keine erneute Berechtigungsabfrage. Tatsächlich verweigerte oder fehlgeschlagene Freigaben werden weiterhin gemeldet und können durch erneutes Aktivieren angefragt werden. Fünf Regressionstests decken wiederholte Aktivierung, teilweise und vollständige Verweigerung, Fehler und unsichere Kontexte ab.

## V1.2.3: Wind relativ zur Blickrichtung

Der Windkompass folgt freigegebenen, nordbezogenen Sensorwerten im nächsten Bildschirmframe. Himmelsrichtungen drehen sich entgegen der Blickrichtung; ein Pfeil zeigt vom Windursprung zur Mitte. Die feste Markierung zeigt nach vorn. Physische Bildschirmdrehung und internes App-Querformat werden berücksichtigt. Veraltete Signale (über drei Sekunden), relative Sensorwinkel ohne Nordbezug oder ungültige Kalibrierung führen zur beschrifteten Nordansicht. Ein eigener Knopf aktiviert den Kompass ohne die Wetterseite zu verlassen. Geräte-/Feldtests bleiben erforderlich.

## V1.3: lesbare Bewegungsanalyse und aufgeräumtes TRACKING

- **DATA → G / IMPACT ANALYSIS**: Sensorereignisse werden einzeln erfasst. Anzeige alle **500 ms**, Diagramm mit dem höchsten Wert pro Intervall über **30 Sekunden**. Auch kurze Ausschläge zwischen zwei Anzeigezyklen bleiben damit erhalten. Die Zeitachse ist fest; Messlücken werden unterbrochen dargestellt.
- **PEAK HOLD**: höchster tatsächlich erfasster Wert der letzten **5 Sekunden**. **MAX**: höchster Wert seit RESET/Seitenstart, separat für G-FORCE und IMPACT. MAX wird beim Wechsel zwischen DATA und TRACKING erhalten; nach Neuladen beginnt eine neue Messung. Diese Werte sind unabhängig vom gespeicherten Tour-Peak.
- **FREEZE / RESUME** hält die G-/Impact-Erfassung, Werte und Verlauf an. Beim Fortsetzen beginnt eine neue Messsequenz mit sichtbarer Lücke, MAX bleibt. **RESET** leert beide Kanäle und den Verlauf, auch im Freeze-Modus. Eine laufende GPS-Tour und ihr eigener Peak laufen unabhängig weiter.
- Fehlen Bewegungssignale länger als drei Sekunden, wird CURRENT als — und der Sensor als veraltet angezeigt. Der 5-Sekunden-Peak und MAX behalten ihre eigene Bedeutung. Hintergrundwechsel erzeugen eine Lücke, keine erfundenen Sensorwerte.
- Kompass, Pitch/Roll und ACCEL bleiben flüssig in DATA. Gyro, G-Analyse und Wetter sind ebenfalls in DATA. Mikrofon-/Schallpegelcode und sämtliche Mikrofonknöpfe sind entfernt.
- TRACKING zeigt die wichtigsten Werte größer; Route, Höhen-/Geschwindigkeitsdiagramm und weitere Statistik lassen sich aufklappen. Geöffnete Details bleiben bei Aktualisierungen offen. Höhe/Tempo und ETA funktionieren bei gültigem GPS auch vor START. Die ETA-Annahme ist ausdrücklich markiert. GPS-Genauigkeit erscheint mit Zahl, Qualitätswort und Farbe (≤10 m gut, ≤25 m mittel, darüber ungenau, veraltet ohne frischen Fix).

Automatisierte Tests verwenden simulierte Sensordaten; echte Sensorqualität und die Bedienung auf einem physischen iPhone SE sind separat am Gerät zu prüfen. Die bestehende Datenbank, Offline-Karten, Touren und das JSON-Backupformat werden nicht migriert.
