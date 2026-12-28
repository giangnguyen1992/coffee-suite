# Küchengerät

Damit sich die Waage nach dem Einschalten von selbst verbindet, braucht das Gerät in der Küche einmal diese Einrichtung. Die Angaben gelten für Chrome und Edge 159, Stand Dezember 2026.

1. Nimm Chrome am Mac oder auf Android, dort [ab Android 10](https://github.com/chromium/chromium/blob/159.0.8154.113/build/config/android/config.gni#L63).
2. Erlaub Chrome im System Bluetooth: [am Mac](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_adapter_mac.mm#L411) in den Systemeinstellungen unter „Datenschutz & Sicherheit“, [auf Android](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/android/java/src/org/chromium/device/bluetooth/ChromeBluetoothAdapter.java#L275) ab Version 12 „Geräte in der Nähe“, bei 10 und 11 den genauen Standort, und der Standortdienst muss an sein.
3. Öffne `chrome://flags/#enable-web-bluetooth-new-permissions-backend`, wähl „Enabled“ und starte Chrome neu. Chrome 159 hat die Einstellung [für Mac und Android](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/about_flags.cc#L5844) und [merkt sich damit die Waage](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag_descriptions.h#L5111).
4. Öffne die App an der Adresse des Servers, mit HTTPS, denn [ohne gibt es kein Bluetooth](https://bluetooth.spec.whatwg.org/). Schalte die Waage ein und tipp einmal auf „Waage auswählen“.

Danach verbindet sie sich von selbst, auch nach einem Neuladen, einer neuen Version der App und einem Neustart von Chrome. Gemessen ist das mit Chrome 159 am Mac ([Neuladen](https://github.com/giangnguyen1992/coffee-suite/issues/12), [Neustart](https://github.com/giangnguyen1992/coffee-suite/issues/39)), für Android steht es bisher nur [im Quellcode](https://github.com/chromium/chromium/blob/159.0.8154.113/components/content_settings/core/browser/website_settings_registry.cc#L217). Chrome 159 sucht die Waage nur, solange die Seite [sichtbar ist und den Fokus hat](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L643).

Die Auswahl gilt in Chrome 159 [je Adresse und Chrome-Profil](https://github.com/chromium/chromium/blob/159.0.8154.113/components/permissions/contexts/bluetooth_chooser_context.cc). `localhost` und [Inkognito](https://github.com/chromium/chromium/blob/159.0.8154.113/components/content_settings/core/browser/website_settings_registry.cc#L217) fragen also für sich. Wer die Website-Einstellungen löscht, [löscht auch die Auswahl](https://github.com/chromium/chromium/blob/159.0.8154.113/components/browsing_data/content/browsing_data_helper.cc#L167).

Fragt die App trotzdem nach der Waage, steht der Grund im Satz daneben:

| Satz in der App | Was fehlt |
|---|---|
| „Dieser Browser findet die Waage nicht von selbst wieder.“ | Die Einstellung aus Schritt 3. Ohne sie [fehlen Chrome und Edge 159 die Funktionen](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/runtime_enabled_features.json5#L7726), mit denen die App die Waage wiederfindet. Sie fragt dann nach jedem Neuladen und wenn die Waage 30 s fort war. |
| „Dieser Browser kennt die Waage nicht.“ | Die Auswahl aus Schritt 4. Kommt der Satz immer wieder, werden die Website-Einstellungen gelöscht, oder es ist nur `#enable-experimental-web-platform-features` an. Das reicht nicht, denn damit [speichert Chrome 159 die Auswahl nicht](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L1952). |

Edge 159 hat die Einstellung [nicht in seiner Liste](https://github.com/giangnguyen1992/coffee-suite/issues/12). Safari kann bis heute in keiner Version [Web Bluetooth](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API#browser_compatibility), und WebKit [hat den Wunsch danach abgelehnt](https://bugs.webkit.org/show_bug.cgi?id=101034). Ein iPad taugt deshalb nicht als Küchengerät für die Waage.

Die Einstellung ist ein Versuch von Chrome und kann mit einer späteren Version wegfallen, vorgemerkt ist das [für Chrome 166](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag-metadata.json#L4838). Die Liste der ausgewählten Geräte (`getDevices`) soll es [ab Chrome 169](https://chromestatus.com/feature/4797798639730688) ohne sie geben. Das ist geplant, nicht zugesagt.
