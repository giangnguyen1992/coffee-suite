# Packungsfoto freistellen: Browser, Server oder iPhone?

Recherche zu Ticket #9, Stand 22.12.2026. Nur Primärquellen gelesen, nichts selbst gemessen und keine Fotos von Kaffeetüten getestet. „Vermutung“ markiert, was keine Quelle belegt.

## Antwort

**Am besten passt das iPhone (oder der Mac): Das Betriebssystem stellt frei, die App nimmt nur das fertige PNG an.** Das kostet kein Modell, keinen Server-RAM und keine Lizenz. Apples Modell ist ausdrücklich für beliebige Gegenstände gebaut.

**Die Transparenz bleibt laut WebKit-Code erhalten, wenn das Motiv in Safari selbst kopiert wird.** Zeigt die App das hochgeladene Foto an, kann Giang es dort lange drücken, „Copy Subject“ wählen und in der App einfügen. Safari legt dabei ein PNG in die Zwischenablage. Kommt die Kopie aus der Fotos-App, ist das Format nicht dokumentiert. Beides braucht einen kurzen Test am echten Gerät.

**Der Server scheidet für gute Modelle voraussichtlich aus.** Für das kleine BiRefNet-V2_lite sind auf der CPU 5,3 GiB RAM gemessen, der CX22 hat 4 GB. Kleine ältere Modelle könnten passen, sind aber deutlich ungenauer.

**Der Browser ist der Ersatzweg, am ehesten Chrome auf dem MacBook.** Auf dem iPhone sind große Speicherspitzen und Abstürze dokumentiert.

## Die drei Wege

| | iPhone / Mac (Apple) | Browser (Transformers.js, imgly) | Server (rembg, onnxruntime-node) |
|---|---|---|---|
| Qualität | Für beliebige Objekte gebaut, keine Benchmark-Zahlen | Je nach Modell mittel bis sehr gut | Dieselben Modelle, auf dem CX22 nur die kleinen |
| Dauer | Netz unter 10 ms (iPhone 14) | imgly: ca. 0,1 s mit WebGPU, 2 s mit 16 Threads, 15 s mit einem Thread (M3 Max), dazu der erste Download | BiRefNet-V2_lite: 3,4 s mit 10 Threads (EPYC 7352); für 2 vCPU keine Messung |
| Download / Paket | 0 | Modell 42 bis 224 MB, WASM 15 bis 29 MB | Modell 5 MB bis 1 GB; rembg-Image ca. 1,6 GB; onnxruntime-node 308 MB entpackt |
| RAM auf dem VPS | 0 | 0, nur Dateien ausliefern | 5,3 GiB bei BiRefNet-V2_lite, **mehr als der Server hat** |
| Lizenz | Teil von iOS/macOS | Hängt am Modell, imgly ist AGPL | rembg MIT, **Standardmodell aber nicht kommerziell** |
| Schritte für Giang | Foto hochladen, lange drücken, kopieren, einfügen | Foto hochladen, warten, prüfen | Foto hochladen, warten, prüfen |
| Offenes Risiko | Format aus der Fotos-App; Test am Gerät fehlt | Speicher in Safari; Modell muss mit WebGPU laufen | Speicher neben Caddy, Mealie und Essensplaner |

## Weg 1: iPhone oder Mac

### Belegt

- **Bedienung:** Foto öffnen, Motiv gedrückt halten, dann „Copy“ oder „Copy Subject“, „Add Sticker“ oder „Share“. Das geht in Fotos, Safari, Quick Look und anderen Apps ([iPhone-Handbuch](https://support.apple.com/guide/iphone/lift-a-subject-from-the-photo-background-iphfe4809658/ios)). Nötig sind iOS 16 und mindestens ein iPhone XS oder XR ([Apple Support](https://support.apple.com/en-us/102460)).
- **Qualität:** Das Modell soll „arbitrary classes of subjects“ erkennen, als Beispiele nennt Apple Möbel, Kleidung und Sammlerstücke. Es rechnet mit 512 × 512 Pixeln und skaliert die Maske kantentreu auf die Fotogröße. Ist es unsicher, bietet es kein Motiv an ([Apple ML Research](https://machinelearning.apple.com/research/salient-object-segmentation)).
- **Dauer:** Das Netz braucht auf einem iPhone 14 typischerweise unter 10 ms ([ebd.](https://machinelearning.apple.com/research/salient-object-segmentation)). Eine Gesamtzeit nennt Apple nicht.
- **Mac:** Vorschau hat den Knopf „Remove Background“ und fragt bei anderen Formaten, ob es in ein PNG umwandeln soll ([Vorschau-Handbuch](https://support.apple.com/guide/preview/remove-a-background-or-extract-an-image-prvw15636/mac)). Im Finder gibt es dieselbe Funktion als Schnellaktion ([Mac-Handbuch](https://support.apple.com/guide/mac-help/perform-quick-actions-in-the-finder-on-mac-mchl97ff9142/mac)).

### Kommt ein PNG mit Transparenz an?

Grundlage ist der WebKit-Code, Commit `d1052a4` vom Hauptzweig. Welche Safari-Version genau diesen Stand enthält, wurde nicht geprüft.

| Weg in die App | Ergebnis laut Quelle | Sicherheit |
|---|---|---|
| „Copy Subject“ auf einem Bild **in Safari**, dann einfügen | WebKit schreibt PNG, außer die Vorlage war TIFF, GIF oder BMP ([Code](https://github.com/WebKit/WebKit/blob/d1052a478608d61e0839a90552156f526b0803f4/Source/WebKit/Platform/cocoa/ImageAnalysisUtilities.mm#L332-L347), [Aufruf](https://github.com/WebKit/WebKit/blob/d1052a478608d61e0839a90552156f526b0803f4/Source/WebKit/UIProcess/ios/WKContentViewInteraction.mm#L11227-L11239)) | Im Code belegt, am Gerät ungetestet |
| Aus der **Fotos-App** kopieren, dann einfügen | Beim Einfügen als Datei liest iOS-Safari PNG, JPEG, GIF und SVG. TIFF ist ausgeschlossen, HEIC kommt nicht vor ([Code](https://github.com/WebKit/WebKit/blob/d1052a478608d61e0839a90552156f526b0803f4/Source/WebCore/platform/cocoa/PasteboardCocoa.mm#L60-L104)) | Offen: Apple dokumentiert nicht, was Fotos ablegt |
| Ausschnitt in Fotos sichern, über **Fotomediathek** hochladen | Je nach Modus darf das System umwandeln ([Apple](https://developer.apple.com/documentation/photosui/phpickerconfiguration-swift.struct/preferredassetrepresentationmode)). WebKit beschreibt den kompatiblen Modus als Umwandlung nach JPEG ([Bug 270470](https://bugs.webkit.org/show_bug.cgi?id=270470), offen) | Offen: Ob das ein PNG trifft, steht nirgends. JPEG hätte keine Transparenz |
| PNG in **Dateien** sichern und von dort hochladen | Der Umwandlungsschritt gehört zum Fotowähler, nicht zur Dateiauswahl ([Code](https://github.com/WebKit/WebKit/blob/d1052a478608d61e0839a90552156f526b0803f4/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L690-L706)) | Vermutung: bleibt unverändert |

- **Zwei Wege zum Einfügen:** Ein `paste`-Ereignis liefert die Bilddaten ohne Umwandlung. `navigator.clipboard.read()` liest das Bild und schreibt es als PNG neu ([Code](https://github.com/WebKit/WebKit/blob/d1052a478608d61e0839a90552156f526b0803f4/Source/WebCore/Modules/async-clipboard/ios/ClipboardImageReaderIOS.mm)). Die zweite Variante braucht HTTPS ([WebKit-Blog](https://webkit.org/blog/10855/async-clipboard-api/)).
- **Praxis:** Ein Entwickler hat unter iOS 27.2 einen Screenshot in Safari eingefügt und `image/png` in voller Auflösung bekommen ([Lumi #97](https://github.com/adirh3/Lumi/issues/97)). Das war kein freigestelltes Motiv.
- Ein anderes Projekt baut genau den Ablauf „Foto in der Seite zeigen, Copy Subject, einfügen“. Es prüft danach auf transparente Pixel und führt die Transparenz selbst noch als ungetestet. Im ersten Test dort war Apples Freisteller deutlich genauer als RMBG-1.4 mit SlimSAM ([Sticker-Camera #1](https://github.com/Jackylodesign/Sticker-Camera/pull/1)).

### Ablauf in der App (Vorschlag)

1. In der Bohne auf „Foto“ tippen, Tüte fotografieren oder Bild wählen. Die App speichert das Original.
2. Die App zeigt das Foto als normales `<img>`. Lange auf die Tüte drücken, „Copy Subject“.
3. Auf „Freigestelltes Bild einfügen“ tippen und bestätigen.
4. Die App prüft, ob transparente Pixel da sind. Fehlen sie, bleibt das Original stehen und es kommt ein Hinweis.

Nach dem Foto sind das drei bis vier Handgriffe. Am Mac geht es über Vorschau und den normalen Datei-Upload.

**Mögliche Abkürzung:** Kurzbefehle hat seit iOS 16 die Aktion „Remove Image Background“, und „Get Contents of URL“ kann seit 16.3 Dateien aus Variablen senden ([Apple](https://support.apple.com/en-us/101583)). Ein Kurzbefehl könnte also freistellen und direkt hochladen (Vermutung, Ausgabeformat nicht dokumentiert). Er bräuchte einen abgesicherten Upload-Endpunkt.

## Weg 2: im Browser

### Belegt

- **`@imgly/background-removal`:** Auf npm liegt 1.7.0 mit `onnxruntime-web` 1.21.0 ([npm](https://registry.npmjs.org/@imgly/background-removal/latest)). Das Repo ist schon bei 1.31.1, aber noch nicht veröffentlicht ([PR 187](https://github.com/imgly/background-removal-js/pull/187)). Lizenz: AGPL ([README](https://github.com/imgly/background-removal-js/blob/main/packages/web/README.md#license)).
- **Dauer bei imgly**, MacBook Pro mit M3 Max: ca. 100 ms mit WebGPU (fp16), 2 s auf der CPU mit 16 Threads und SIMD, 15 s mit einem Thread. Das kleinste Modell (42 MB) lieferte Artefakte und wurde dort verworfen ([img.ly](https://img.ly/blog/browser-background-removal-using-onnx-runtime-webgpu/)). Viele Threads brauchen zwei zusätzliche Header, COOP und COEP ([README](https://github.com/imgly/background-removal-js/blob/main/packages/web/README.md#performance)).
- **Transformers.js** 4.3.2 steht unter Apache-2.0 ([npm](https://registry.npmjs.org/@huggingface/transformers/latest)) und hat eine Funktion `background-removal`. Nicht jedes Modell läuft: `BiRefNet_lite` bricht auch mit 4.3.2 ab, mit WebGPU am Limit für Speicherpuffer und mit WASM an `bad_alloc`. `ormbg` lief in ca. 0,65 s (Chrome 156, Apple-GPU, 1024 × 683) ([Issue 1972](https://github.com/huggingface/transformers.js/issues/1972#issuecomment-7253062442)).
- **BiRefNet-V2_lite** (Dezember 2026) bietet fertige Dateien für Transformers.js mit 42, 72 oder 144 MB ([Modellkarte](https://huggingface.co/ZhengPeng7/BiRefNet-V2_lite-DIS5K#onnx)). Messwerte aus einem Browser fehlen dort.

### Safari und iPhone

- Ein Fehler in WebKit treibt den Speicher bei bestimmten ONNX-Paketen hoch: 5,7 bis 6,0 GB statt 0,9 bis 1,0 GB bei einem 36-MB-Modell (WebKit 18.2, Linux). Betroffen ist das Standardpaket von `onnxruntime-web` ab 1.21.0. Neueres WebKit 27.2 liegt bei ca. 1,5 GB ([Issue 33516](https://github.com/microsoft/onnxruntime/issues/33516)). Der WebKit-Bug ist offen ([304810](https://bugs.webkit.org/show_bug.cgi?id=304810)).
- Ein Entwickler nennt 2.048 MB als Seitenlimit auf einem iPhone 16 Pro Max ([Issue 1835](https://github.com/huggingface/transformers.js/issues/1835)). Abstürze auf iOS sind seit 2025 gemeldet und offen ([Issue 1242](https://github.com/huggingface/transformers.js/issues/1242)).
- Der Autor von Transformers.js empfiehlt für Handys kleine Modelle wie MODNet ([Issue 1237](https://github.com/huggingface/transformers.js/issues/1237)). MODNet ist aber für Porträts gemacht ([Modellkarte](https://huggingface.co/Xenova/modnet)).

**Einschätzung:** Auf dem MacBook in Chrome ist das ein brauchbarer Ersatzweg. Auf dem iPhone spricht nichts dafür, weil iOS es selbst kann.

## Weg 3: auf dem Server

Der VPS ist laut Runbook des Essensplaners ein CX22 (2 vCPU, 4 GB RAM). Darauf laufen Caddy, Mealie und der Essensplaner, alle ohne Speichergrenze in den Compose-Dateien.

### Belegt

- **BiRefNet-V2_lite auf der CPU:** 3,4 s und **5,3 GiB** RAM in der Spitze, mit der 8-Bit-Datei sogar 6,0 GiB und 4,8 s. Hardware: 10 Threads auf einem AMD EPYC 7352 ([Modellkarte](https://huggingface.co/ZhengPeng7/BiRefNet-V2_lite-DIS5K#onnx)). Die Eingabe ist fest auf 1024 × 1024. Ein kleineres Foto hilft hier also nicht.
- **rembg** steht unter MIT, das CPU-Image ist ca. 1,6 GB groß ([README](https://github.com/danielgatis/rembg#usage-with-docker)). Standard ist inzwischen RMBG-2.0 mit ca. 1 GB, das für kommerzielle Nutzung einen bezahlten Vertrag verlangt ([README](https://github.com/danielgatis/rembg#available-models)). Das Dockerfile lädt es vorab ([Dockerfile](https://github.com/danielgatis/rembg/blob/main/Dockerfile)).
- **RAM bei rembg**, nur Berichte einzelner Nutzer: Ein 5000-Pixel-Bild scheiterte mit 4 GB und brauchte bis 6,5 GB ([2023](https://github.com/danielgatis/rembg/issues/175#issuecomment-1422797518)). Der Servermodus lag nach 2 bis 3 Bildern bei 1,5 GB und wuchs weiter ([2025](https://github.com/danielgatis/rembg/issues/752#issuecomment-3312247255)). Ob das behoben ist, blieb offen.
- **`onnxruntime-node`** 1.31.1 steht unter MIT und ist entpackt 308 MB groß, weil alle Plattformen drinstecken ([npm](https://registry.npmjs.org/onnxruntime-node/latest)). Die Bibliothek für Linux x64 allein hat 48 MB ([Dateiliste](https://unpkg.com/onnxruntime-node@1.31.1/?meta)). Unter Linux x64 lädt die Installation zusätzlich CUDA-Dateien, abschaltbar mit `--onnxruntime-node-install=skip` ([README](https://github.com/microsoft/onnxruntime/blob/main/js/node/README.md#cuda-ep-installation)).
- **`@imgly/background-removal-node`** ist seit Februar 2024 unverändert (1.4.5) und AGPL ([npm](https://registry.npmjs.org/@imgly/background-removal-node)).

### Einschätzung

- BiRefNet-V2_lite passt nach den Messwerten nicht in 4 GB. Für das ältere BiRefNet_lite fehlt eine Messung, seine Datei ist größer. Mit Auslagern auf die Platte würde es sehr langsam und könnte die anderen Container stören (Vermutung).
- Kleine Modelle wie U-2-Netp (5 MB) oder Silueta (44 MB) könnten passen (Vermutung, keine Quelle nennt ihren RAM auf so einem Server). Dann bräuchte es ein Speicherlimit, einen eigenen Prozess und immer nur ein Bild zur Zeit.
- Ein größerer Server nur dafür lohnt sich bei einer Handvoll Bohnen im Monat kaum.

## Modelle: Lizenz der Gewichte und Genauigkeit

maxF auf DIS-VD, höher ist besser. Der Test enthält schwierige, feingliedrige Objekte. Für Kaffeetüten zeigt er nur die Rangfolge, nicht die erwartbare Qualität. Werte aus dem [BiRefNet-Paper](https://arxiv.org/abs/2401.03407) und der [V2_lite-Karte](https://huggingface.co/ZhengPeng7/BiRefNet-V2_lite-DIS5K#results).

| Modell | Lizenz der Gewichte | ONNX-Größe | maxF | Hinweis |
|---|---|---|---|---|
| [BiRefNet-V2_lite](https://huggingface.co/ZhengPeng7/BiRefNet-V2_lite-DIS5K) | MIT plus DINOv3-Lizenz | 144 / 72 / 42 MB | 0,907 | Eine Fassung für allgemeine Fotos [fehlt noch](https://github.com/ZhengPeng7/BiRefNet-V2#models-for-general-use-in-practical-applications) |
| [BiRefNet](https://huggingface.co/onnx-community/BiRefNet-ONNX) | MIT | 973 / 490 MB | 0,891 | Zu groß für VPS und Handy |
| [BiRefNet_lite](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX) | MIT | 224 / 115 MB | 0,862 | Wert der Variante SwinT im Paper; läuft derzeit nicht in Transformers.js |
| [IS-Net bei onnx-community](https://huggingface.co/onnx-community/ISNet-ONNX) | AGPL-3.0 | 176 / 88 / 44 MB | 0,791 | Wert gilt für das Original-IS-Net |
| [U-2-Net](https://github.com/xuebinqin/U-2-Net) | Apache-2.0 (Repo) | 176 MB, „p“ 5 MB | 0,753 | Wert gilt für das große Modell |
| [RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4) / [2.0](https://huggingface.co/briaai/RMBG-2.0) | **Nur nicht kommerziell** | 176 / 1.024 MB | keine Angabe | 2.0 nur nach Anmeldung bei Hugging Face |
| [ormbg](https://huggingface.co/schirrmacher/ormbg) | Apache-2.0 | 176 / 88 / 44 MB | keine Angabe | Für Bilder mit Menschen optimiert |
| [MODNet](https://huggingface.co/Xenova/modnet) | Apache-2.0 | 26 / 13 / 7 MB | keine Angabe | Für Porträts |

- **BiRefNet:** Die Trainingsdaten sind teils nur für Forschung freigegeben. Der Autor hält die Gewichte trotzdem für frei nutzbar, ausdrücklich ohne Rechtsberatung ([README](https://github.com/ZhengPeng7/BiRefNet#commercial-use-of-the-released-weights)).
- **AGPL:** Bei imgly und diesem IS-Net gilt dieselbe Frage wie bei Mousetail. Wer die App übers Netz nutzt, müsste den Quellcode bekommen können. Das Repo ist privat (Einschätzung, keine Rechtsberatung).

## Was offen bleibt

1. **Test am iPhone, ca. 5 Minuten:** Kommt „Copy Subject“ aus Safari mit Transparenz an, und was liefert die Kopie aus der Fotos-App?
2. **Qualität bei Kaffeetüten:** Keine Quelle testet sie. Knifflig sein könnten glänzende Folie, helle Tüten vor hellem Grund und Finger im Bild (Vermutung).
3. **BiRefNet-V2_lite in Chrome auf dem MacBook:** Ob es mit WebGPU läuft, ist nicht belegt.
4. **Auflösung:** Apple sagt, dass die Bildgröße bei VisionKit begrenzt ist, nennt aber keine Zahl ([WWDC23](https://developer.apple.com/videos/play/wwdc2023/10176/)). Für eine Karte dürfte es reichen (Vermutung).
