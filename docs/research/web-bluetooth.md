# Web Bluetooth im Alltag

Recherche zu [Ticket #7](https://github.com/giangnguyen1992/coffee-suite/issues/7), Stand 22. Dezember 2026.

## Antwort

**Mit Chrome im Auslieferungszustand verbindet sich die Seite nach einem Neuladen nicht von selbst, weder auf macOS noch auf Android.** Nach jedem Neuladen und jedem Chrome-Neustart braucht es einen Tipp in der App, dann die Auswahl der Waage im Dialog und die Bestätigung.

**Mit einem Flag geht es laut Quellcode ohne Dialog, auf beiden Systemen.** `chrome://flags/#enable-web-bluetooth-new-permissions-backend` speichert die Freigabe dauerhaft und schaltet `getDevices()` und `watchAdvertisements()` frei. Die Waage muss dabei an sein, die Seite sichtbar und im Fokus. Das Flag ist experimentell und wird einmal pro Gerät von Hand gesetzt.

| | Chrome auf macOS | Chrome auf Android |
|---|---|---|
| Neuladen oder Neustart, ohne Flag | Dialog | Dialog |
| Neuladen oder Neustart, mit Flag | ohne Dialog, nach kurzem Lauschen auf die Waage | ebenso; ist die Waage im System gekoppelt, evtl. auch ohne Lauschen |
| Seite bleibt offen, Waage war über Nacht aus, ohne Flag | meist Dialog, weil Chrome die Waage nach 3 Minuten vergisst | evtl. ohne Dialog, siehe Abschnitt 3 |
| Tab im Hintergrund | Verbindung und Messwerte laufen weiter | Seite wird nach etwa 1 Minute eingefroren |

Das Display bleibt mit der Screen Wake Lock API an, solange die Seite sichtbar ist. Die Installation als PWA ändert an der Freigabe nichts. Ein Tablet braucht mindestens Android 10, besser Android 12 oder neuer.

Nichts davon ist an der echten Waage getestet. Die Prüfpunkte stehen am Ende.

## Welche Chrome-Version gemeint ist

Fast alle Nutzer haben heute Chrome 159: [macOS](https://versionhistory.googleapis.com/v1/chrome/platforms/mac/channels/stable/versions/all/releases) 159.0.8154.113, [Android](https://versionhistory.googleapis.com/v1/chrome/platforms/android/channels/stable/versions/all/releases) 159.0.8154.112. Chrome 160 wird als „Early Stable“ verteilt und erscheint regulär am [5. Januar 2027](https://chromiumdash.appspot.com/fetch_milestone_schedule?mstone=160). Quellcode-Links zeigen auf den Tag `159.0.8154.113`. Der Zustand der Flags ist in 160 und im Hauptzweig (162) gleich.

**Belegt** heißt: steht so in Spezifikation, Quellcode oder Herstellerdoku. **Vermutung** heißt: aus dem Code geschlossen, nicht ausprobiert.

## 1. Verbinden ohne Dialog

### Ohne Flag (belegt)

- `requestDevice()` öffnet immer den Dialog und verlangt eine [frische Nutzergeste](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L877). Beim Laden der Seite kann der Dialog also nicht von selbst aufgehen. Jeder Tipp in der App zählt als Geste, etwa der auf die Person.
- `getDevices()` und `watchAdvertisements()` haben den Status [`experimental`](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/runtime_enabled_features.json5#L7726) und fehlen damit in normalem Chrome. Die [MDN-Daten](https://github.com/mdn/browser-compat-data/blob/main/api/Bluetooth.json) und der [Implementierungsstand](https://github.com/whatwg/bluetooth/blob/main/implementation-status.md) nennen für beide Systeme ebenfalls ein Flag.
- Die Freigabe liegt nur [im Arbeitsspeicher](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/bluetooth_allowed_devices_map.h). Nach dem Neuladen gilt sie zwar noch, die Seite kommt ohne `getDevices()` aber nicht mehr an das Gerät heran.
- Google beschreibt das Problem selbst so: Die Nutzer müssen das Gerät [„on every visit to the page“](https://chromestatus.com/feature/4797798639730688) neu auswählen.
- Auch per Unternehmensrichtlinie lässt sich eine Waage nicht vorab freigeben. Für USB, HID und Serial gibt es solche Richtlinien, für Bluetooth nur [„verbieten“ oder „fragen“](https://github.com/chromium/chromium/blob/159.0.8154.113/components/policy/resources/templates/policy_definitions/ContentSettings/DefaultWebBluetoothGuardSetting.yaml).

### Mit Flag (belegt)

- `#enable-web-bluetooth-new-permissions-backend` gibt es für [Desktop und Android](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/about_flags.cc#L5844). Laut [Beschreibung](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag_descriptions.h#L5111) bringt es „persistent storage of device permissions“ und beide Funktionen. Es ist ab Werk [aus](https://github.com/chromium/chromium/blob/159.0.8154.113/content/public/common/content_features.cc#L1435).
- Die Freigabe landet dann [pro Origin in den Website-Einstellungen des Chrome-Profils](https://github.com/chromium/chromium/blob/159.0.8154.113/components/permissions/contexts/bluetooth_chooser_context.cc), auf [Desktop und Android](https://github.com/chromium/chromium/blob/159.0.8154.113/components/content_settings/core/browser/website_settings_registry.cc#L217). Sie gilt, bis jemand sie dort entfernt oder die Websitedaten löscht.
- `#enable-experimental-web-platform-features` allein reicht nicht: Es macht die Funktionen sichtbar, speichert aber nichts. `getDevices()` liefert dann nur Geräte, die [Chrome gerade kennt](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L1952).

### Ablauf mit Flag

`getDevices()` → `watchAdvertisements()` → warten auf `advertisementreceived` → `gatt.connect()`. So macht es auch das [Google-Beispiel](https://googlechrome.github.io/samples/web-bluetooth/watch-advertisements-and-connect-async-await.html) ([Code](https://github.com/GoogleChrome/samples/blob/gh-pages/web-bluetooth/watch-advertisements-and-connect-async-await.js)).

- Das Lauschen ist nötig, weil `connect()` nur Geräte findet, die [im Zwischenspeicher des Adapters](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L2493) stehen. Sonst kommt `NetworkError: Bluetooth Device is no longer in range`. Verlässt die letzte Bluetooth-Seite ihr Dokument, gibt Chrome den [Adapter frei](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/bluetooth_adapter_factory_wrapper.cc#L85). Vermutung: Nach dem Neuladen ist der Zwischenspeicher deshalb leer.
- Auf Android füllt Chrome ihn beim Start mit den [im System gekoppelten Geräten](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/android/java/src/org/chromium/device/bluetooth/ChromeBluetoothAdapter.java#L236). Vermutung: Bei einer gekoppelten Waage klappt `connect()` dort sofort.
- `getDevices()` und `watchAdvertisements()` verlangen im Code keine Nutzergeste.
- Das Lauschen bricht ab, sobald die Seite [verdeckt ist oder den Fokus verliert](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L643). Am Mac heißt das: Klickt man in ein anderes Fenster, endet die Suche und muss bei Rückkehr neu starten. Die [Spezifikation](https://bluetooth.spec.whatwg.org/#handling-visibility-change) verlangt nur den Abbruch bei fehlender Sichtbarkeit.

### Wie verlässlich ist das Flag?

- Google rät ausdrücklich ab: [„Do Not Depend On Flags“](https://github.com/chromium/chromium/blob/main/docs/flag_expiry.md). Dieses hier hat das Ablaufdatum [Chrome 166](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag-metadata.json#L4838). Solche Daten werden oft verlängert; das Flag gibt es seit [Chrome 83](https://github.com/whatwg/bluetooth/blob/main/implementation-status.md).
- Am Mac lässt sich dasselbe über die Startoption `--enable-features=WebBluetoothNewPermissionsBackend` setzen. Startoptionen sind vom [Ablauf der Flags](https://github.com/chromium/chromium/blob/main/docs/flag_expiry.md) nicht betroffen, garantiert sind sie auch nicht.
- **Freigabe für alle:** Chromestatus nennt für `getDevices()` und `forget()` [Chrome 169](https://chromestatus.com/feature/4797798639730688) auf Desktop und Android (Stufe „Prepare to ship“, zuletzt geändert am 14. September 2026). Chrome 169 ist für den [11. Mai 2027](https://chromiumdash.appspot.com/fetch_milestone_schedule?mstone=169) geplant. Sicherheits- und Datenschutzprüfung stehen dort auf „Pending“, und im Hauptzweig ist die Funktion noch aus. Das ist ein Plan, keine Zusage. Schon [2020](https://groups.google.com/a/chromium.org/g/blink-dev/c/lqCQ63CTKEQ/m/ENgtK69gBgAJ) gab es einen Antrag auf Freigabe.
- `watchAdvertisements()` steht dagegen auf [„No longer pursuing“](https://chromestatus.com/feature/5180688812736512). Käme nur `getDevices()`, fehlte nach heutigem Code der Schritt, der die Waage nach dem Neuladen wieder auffindbar macht. Wie Google das löst, ist offen.

Die App kann zur Laufzeit prüfen, was da ist: `'getDevices' in navigator.bluetooth`.

## 2. Neuladen, Seitenwechsel, Hintergrund, Sperre

| Ereignis | Was passiert | Status |
|---|---|---|
| Neuladen, Tab schließen | Verbindung endet, denn sie [gehört zum Dokument](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/frame_connected_bluetooth_devices.cc) | belegt |
| Seitenwechsel in der App ohne Neuladen (SvelteKit-Navigation) | Dokument bleibt, Verbindung bleibt | folgt daraus |
| Wechsel zu fremder Seite und zurück | Wie Neuladen, der Zurück-Cache ist [gesperrt](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L2826) | belegt |
| Tab im Hintergrund, macOS | Verbindung bleibt. Verbundene Tabs werden weder [eingefroren](https://github.com/chromium/chromium/blob/159.0.8154.113/components/performance_manager/freezing/freezing_policy.cc#L943) noch zum Speichersparen [verworfen](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/performance_manager/policies/discard_eligibility_policy.cc#L396). Messwerte werden [nicht gedrosselt](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/scheduler/main_thread/frame_scheduler_impl.cc#L547), Timer im Code schon | belegt |
| Tab im Hintergrund oder Display gesperrt, Android | Chrome [friert unsichtbare Seiten](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/scheduler/main_thread/page_scheduler_impl.cc#L835) nach [1 Minute](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/scheduler/main_thread/page_scheduler_impl.cc#L55) ein. Dort gibt es keine Ausnahme für Bluetooth, nur für hörbaren Ton | belegt |
| Folge auf Android | Messwerte kommen eingefroren nicht im Code an. Ob die Verbindung hält und ob gestaute Werte nachgeliefert werden, ist offen | Vermutung |
| Mac schläft ein | Nicht untersucht, vermutlich Verbindungsabbruch | Vermutung |

Nach jedem Abbruch meldet die Seite `gattserverdisconnected`. Dienste und Characteristics sind dann ungültig und müssen [neu geholt werden](https://bluetooth.spec.whatwg.org/#persistence). Ein Service Worker kann die Verbindung nicht halten: Die Schnittstelle gibt es [nur im Fenster](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/modules/bluetooth/bluetooth.idl), der Wunsch nach [Service Workern](https://github.com/whatwg/bluetooth/issues/422) ist offen.

## 3. Die Seite bleibt einfach offen (ohne Flag)

Solange das Dokument lebt, darf die Seite `device.gatt.connect()` ohne Dialog erneut aufrufen. Google hat dafür ein [Beispiel mit wachsenden Wartezeiten](https://googlechrome.github.io/samples/web-bluetooth/automatic-reconnect-async-await.html). Ob es klappt, hängt wieder am Zwischenspeicher:

- **macOS:** Chrome räumt [alle 0,5 Sekunden](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_adapter_mac.mm#L562) Geräte weg, die weder verbunden noch gekoppelt sind und deren letztes Lebenszeichen über [180 Sekunden](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_adapter.cc#L711) alt ist (belegt). Als Lebenszeichen zählen die Bluetooth-Anzeigen beim Suchen, nicht die Messwerte. Vermutung: Schaltet sich die Waage nach einer längeren Verbindung ab, ist sie fast sofort vergessen, und nur der Dialog hilft. Ausnahme: Der Mac führt sie als [gekoppelt](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_low_energy_device_mac.mm#L102).
- **Android:** Aufgeräumt wird nur [rund um eine Suche](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_adapter_android.cc#L426) und beim Entkoppeln (belegt). Vermutung: Verbindet man sich direkt nach der Auswahl, bleibt die Waage bekannt, und `connect()` klappt auch am nächsten Morgen. Chrome nutzt [`autoConnect = false`](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/android/java/src/org/chromium/device/bluetooth/ChromeBluetoothDevice.java#L165), die App müsste es also wiederholen, bis die Waage an ist. Beendet Android Chrome im Hintergrund, ist wieder der Dialog nötig.

## 4. Screen Wake Lock

- Verfügbar seit [Chrome 84](https://github.com/mdn/browser-compat-data/blob/main/api/WakeLock.json) auf beiden Systemen, ohne Flag und ohne Nachfrage.
- Die Sperre endet, sobald die Seite [unsichtbar wird](https://www.w3.org/TR/screen-wake-lock/#handling-document-loss-of-visibility). Die App muss sie bei `visibilitychange` [neu anfordern](https://developer.chrome.com/docs/capabilities/web-apis/wake-lock).
- Der Browser darf sie jederzeit lösen, etwa bei [schwachem Akku oder im Energiesparmodus](https://www.w3.org/TR/screen-wake-lock/#auto-releasing-wake-locks). Ein Tablet am Netzteil vermeidet das.
- Gegen den Ausschaltknopf hilft sie nicht.

Damit bleibt die Seite auf dem Tablet sichtbar und wird nicht eingefroren. Das ist der sauberste Weg um das Android-Verhalten aus Abschnitt 2 herum.

## 5. Installation als PWA

- Eine installierte App nutzt auf Android [dasselbe Chrome-Profil](https://web.dev/articles/webapks) und fragt Berechtigungen genauso ab wie jede Website (belegt).
- Die Bluetooth-Freigabe hängt am Origin. Im geprüften Code kommt die Installation nicht vor. Vermutung: Sie erspart weder Dialog noch Flag, und die Freigabe aus dem Browser gilt auch in der App.
- Praktischer Nutzen: eigenes Fenster ohne Tabs, also weniger versehentliches Neuladen und Verdecken. In der Android WebView läuft Web Bluetooth [nicht](https://github.com/whatwg/bluetooth/blob/main/implementation-status.md#unsupported-platforms).

## 6. Was das Android-Tablet braucht

| Punkt | Mindestens | Besser |
|---|---|---|
| Android | [10 (API 29)](https://github.com/chromium/chromium/blob/159.0.8154.113/build/config/android/config.gni#L63), darunter gibt es kein aktuelles Chrome | 12 oder neuer |
| Berechtigung | Android 10 und 11: [genauer Standort für Chrome und eingeschalteter Standortdienst](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/android/java/src/org/chromium/device/bluetooth/ChromeBluetoothAdapter.java#L275) | Ab Android 12: nur „Geräte in der Nähe“, Standort nicht nötig |
| Bluetooth | Bluetooth Low Energy | gleich |
| Chrome | Aktuell, aus dem Play Store. Auf Tablets ohne Google-Dienste vor dem Kauf prüfen | Updates laufen lassen |
| Seite | HTTPS (die Schnittstelle verlangt einen [sicheren Kontext](https://bluetooth.spec.whatwg.org/)) | Netzteil dauerhaft dran |

Auf dem Mac braucht Chrome die Bluetooth-Berechtigung von macOS (Systemeinstellungen, Datenschutz & Sicherheit).

## 7. Was das Protokoll der Waage dazu sagt

Aus dem [Herstellerdokument v1.0.3](https://github.com/TIMEMORE-COFFEE/open-scale-protocol/blob/main/Timemore%20Black%20Mirror%20SCALE%20BLE%20Protocol.md):

- Die Waage kennt zwei Arten, sich zu melden: `01` „whitelist advertising“ und `02` „general advertising“. Dazu gibt es den Befehl „Forget paired device“ (`1A`).
- Vermutung: Nach einer Kopplung meldet sie sich evtl. nur noch beim bekannten Gerät. Das kann den Wechsel zwischen MacBook, Tablet und Timemore-App stören.
- Ob der Dienst `FFF0` in der Bluetooth-Anzeige steht, sagt das Dokument nicht. Davon hängt ab, ob der Dialog nach Dienst filtern kann oder nach Namen filtern muss. `FFF0` gehört in jedem Fall in `filters` oder `optionalServices`, sonst ist der Zugriff gesperrt.

## Prüfpunkte für „Waage am Mac testen“

1. Flag setzen, Waage einmal auswählen, Seite neu laden: Verbindet sie sich ohne Dialog? Wie lange dauert es?
2. Dasselbe nach Chrome-Neustart, nach Mac-Neustart und am nächsten Morgen.
3. Klappt nach dem Neuladen `connect()` direkt, oder braucht es vorher `watchAdvertisements()`?
4. Ohne Flag, Seite offen: Waage aus, 1 und 5 Minuten warten, Waage an. Klappt `connect()` noch?
5. Erscheint die Waage in den Bluetooth-Einstellungen des Macs als gekoppelt? Ändert das Punkt 4?
6. Was steht in der Bluetooth-Anzeige: Name, `FFF0`, Herstellerdaten, `01` oder `02`? Nachsehen in `chrome://bluetooth-internals`.
7. Sieht ein zweites Gerät die Waage noch, nachdem sie mit dem Mac verbunden war?
8. Tab im Hintergrund, Fenster verdeckt, Mac kurz im Ruhezustand: Kommen weiter 10 Werte pro Sekunde, kommt `gattserverdisconnected`?
9. Meldet sich die Waage nach dem Einschalten von selbst, oder braucht es einen Knopfdruck?

Sobald ein Tablet da ist, zusätzlich: die Punkte 1 bis 4 und 7 wiederholen, Display sperren und nach 2 Minuten entsperren, Wake Lock über eine Stunde.

## Offen geblieben

- Der Stand im [Chromium-Bugtracker](https://issues.chromium.org/issues/40452449) war ohne Anmeldung nicht lesbar.
- Ob `getDevices()` in Chrome 169 wirklich kommt und ob das Wiederverbinden dann ohne `watchAdvertisements()` geht.
