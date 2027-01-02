# OpenWidget.VAG

*Dude, where's my Škoda?*

iPhone and CarPlay widgets for connected Škoda cars in India: fuel, range, trips and where you parked, without opening the app.

![Three iPhones showing fuel, range and trip widgets: a blue Kushaq, a red Slavia and a green Kylaq](docs/hero.png)

It is one script for [Scriptable](https://apps.apple.com/app/scriptable/id1405459188), a free iPhone app. You don't need a Mac, a developer account or a server.

> [!IMPORTANT]
> **This is unofficial.** It is not made or endorsed by Škoda Auto or Volkswagen. It uses the private service behind the MyŠkoda Plus app, with your own account. That may be against their terms, and it can stop working at any time. For personal use, at your own risk.

All pictures here use sample data and come from the PC preview. The iPhones above are drawings. An iPhone draws fonts and spacing slightly differently.

## Will it work with my car?

| | Status |
|---|---|
| Škoda Kushaq with the plug-in dongle (OBD port) | Works. Tested on one car, a 2023 Style 1.0 TSI |
| Škoda Slavia or Kylaq with the plug-in dongle | Pictures, colours and tank size are included, but untested on a real car |
| Any of these with a factory eSIM | Code is included, but untested |
| Other cars | No pictures or settings yet, see [Adding another car](#adding-another-car) |
| Cars outside India | No. They use a different service, which has an [official API](https://public.api.connect.skoda-auto.cz/docs) |

You need an active connected-car plan, and live car data showing in **MyŠkoda Plus**.

The widget is **read-only**. It cannot lock the car or start the engine or AC.

## Install

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) and open it once.
2. Download [OpenWidget.VAG.zip](https://github.com/Not-ZeoN/OpenWidget.VAG/releases/latest/download/OpenWidget.VAG.zip), the latest version, then unzip it. On an iPhone, tap the ZIP in the Files app.
3. Copy `openWidgetVAG.js` and the whole `cars` folder into **iCloud Drive > Scriptable**:

   ```text
   Scriptable/
   ├── openWidgetVAG.js
   └── cars/
       ├── kushaq/
       │   ├── brilliant-silver.png
       │   └── ...
       ├── slavia/
       │   └── ...
       └── kylaq/
           └── ...
   ```

4. In Scriptable, run **openWidgetVAG** and tap **Sign in**. Enter your MyŠkoda Plus mobile number, then the SMS code.
5. Run it again and tap **Change design** to pick a look.
6. Add a Scriptable widget to your Home Screen. Touch and hold it, tap **Edit Widget**, and choose **openWidgetVAG** as the script.

**No SMS?** Some accounts only get a code from one of the two sign-in services. Tap **Use car service** when entering your number. Don't keep retrying, because sign-ins are rate-limited.

### Update

Your version is at the top of the menu when you run the script. If it shows none, you have a copy from before v1.0. The [releases page](https://github.com/Not-ZeoN/OpenWidget.VAG/releases) lists every version and what changed.

1. If you changed anything under `SETTINGS` at the top of the script, note it down. Updating replaces it.
2. Download the [latest version](https://github.com/Not-ZeoN/OpenWidget.VAG/releases/latest/download/OpenWidget.VAG.zip) and unzip it.
3. Copy `openWidgetVAG.js` and the `cars` folder into **iCloud Drive > Scriptable**, replacing the old ones. If you added pictures of your own to `cars`, keep a copy first, because the whole folder is replaced.
4. Put your settings back.

You stay signed in, and your design, colour and widgets stay as they were.

**Updating from `kushaq-widget.js`?** Do the same, then choose **openWidgetVAG** under **Edit Widget** on each widget and delete the old script.

### Open MyŠkoda Plus when you tap the widget

MyŠkoda Plus has no public link, so this needs a small shortcut:

1. In Apple's **Shortcuts** app, tap **+** and add the **Open App** action.
2. Choose **MyŠkoda Plus** as the app.
3. Name the shortcut exactly `MySkoda`.

To open the parked location instead, add `maps` to the widget's Parameter.

## Designs

![All eleven designs](docs/designs.png)

| Design | Shows |
|---|---|
| `modern` | Car, fuel and range, with buttons for Find car, Directions, Fuel and Refresh |
| `modern2` | The same, with trip data in place of the buttons on the medium widget |
| `showroom` | A large car and a fuel bar |
| `bento` | Tiles with the most data |
| `week` | Distance per day for the last seven days |
| `activity` | Rings for fuel, driver score and km/l |
| `trip` | Your last trip as a boarding pass |
| `month` | A four-week heat map |
| `classic` | Dials for fuel and the odometer. The odometer dial goes round once every 10,000 km |
| `ring`, `minimal` | Simpler layouts |

Small, medium and large widgets are supported:

![Small and large widgets](docs/sizes.png)

There are three Lock Screen widgets too:

![Lock Screen widgets](docs/lock-screen.png)

### CarPlay

The small widget also works in CarPlay, on iOS 26 or newer:

1. While parked, open **Settings > General > CarPlay** on your iPhone and tap your car.
2. Tap **Widgets > Add Widgets** and add the small **Scriptable** widget.

It is for viewing only. Tapping it won't open MyŠkoda Plus or the map, because Scriptable is not a CarPlay app.

## Themes

![Light, dark, transparent and clear themes](docs/themes.png)

| Theme | Use it for |
|---|---|
| `auto` | Following the phone's light or dark mode (default) |
| `light`, `dark` | Always one or the other |
| `transparent` | Showing your wallpaper. Needs iOS 27.2 or newer |
| `clear` | iOS Clear or Tinted icons, which turn everything white |

## Cars and colours

![Kushaq and Slavia, before and after the facelift, and Kylaq](docs/cars.png)

<details>
<summary>Every Kushaq colour</summary>

![Every Kushaq colour, before and after the facelift](docs/colours.png)

</details>

<details>
<summary>Every Slavia colour</summary>

![Every Slavia colour, before and after the facelift](docs/colours-slavia.png)

</details>

<details>
<summary>Every Kylaq colour</summary>

![Every Kylaq colour](docs/colours-kylaq.png)

</details>

The script reads your car's model, colour and model year from your account. The colour is only available with the Škoda account sign-in; the car service doesn't send it, so the car stays silver until you choose one.

The facelifted Slavia went on sale in October 2026, so a 2026 Slavia could be either shape. It is drawn with the old one unless its colour was only sold on the facelift.

To show something else, run the script and tap **Car, colour and shape**.

## One look per widget

Each widget has a **Parameter** box under **Edit Widget**. Words there override your saved choices for that widget only:

| Parameter | Result |
|---|---|
| `modern2 dark` | Modern 2, always dark |
| `month transparent` | Heat map over your wallpaper |
| `modern2 lava blue` | A different colour |
| `modern2 candy white black roof facelift` | Colour, roof and shape |
| `slavia modern2 crystal blue` | Another car |
| `ring maps` | Tapping opens the parked location |
| `demo` | Sample data, no sign-in needed |

## Settings

These are at the top of `openWidgetVAG.js`. [Updating](#update) replaces them, so keep a note of your changes:

| Setting | Default | Meaning |
|---|---|---|
| `name` | `null` | Name on the widget. `null` uses your car's own |
| `tankLitres` | `null` | Tank size, used for the range after a full refuel. `null` uses your car's: 50 for the Kushaq, 45 for the Slavia and Kylaq |
| `litresPerPercent` | `null` | Fuel for each 1% on the gauge, used for the range and km/l. `null` uses 0.4 for the Kushaq, 0.36 for the Slavia and Kylaq |
| `kmPerLitre` | `14` | Used until your trips give a real figure |
| `useTripEconomy` | `true` | Work out km/l from your last four weeks of trips |
| `mapsApp` | `"google"` | Or `"apple"` |
| `shortcut` | `"MySkoda"` | Name of the shortcut that opens the app |
| `refreshMinutes` | `20` | Earliest next refresh. iOS decides the actual time |

## Good to know

- **"as of" is when the car last sent data**, not when the widget last checked. A parked car may send nothing for hours.
- **Refresh** gets the newest data the server has. It can't wake the car.
- **Distances come from the odometer**, which counts whole kilometres. The distance sent with each trip is only used when the odometer is missing or hasn't moved.
- **Range and km/l are estimates.** The car only sends a fuel percentage, never litres or km/l. Both are worked out from how far you drove for each 1% over the last four weeks. Trips with a refuel are left out.
- **The gauge sticks near 100% after a refuel**, for about 150 km on the test car. Until it reaches 95%, the range counts down from a full tank by the odometer. If you stopped short of a full tank but the gauge still shows 100%, the range will be too high.
- **`litresPerPercent` was measured on one Kushaq**, using one refuel. The figure for the Slavia and Kylaq is only an estimate from their smaller tank. To check yours, fill to the top, drive until the gauge is well below 95%, then fill to the top again. Take the litres you added away from your tank size, and divide by the percentage shown just before that second refuel.
- **"Sign in again"** means the server refused to renew your login. Run the script and sign in again.

## Privacy

- There is no server and no analytics. Your login is stored in the iPhone's Keychain.
- Your data goes only to the services the official app uses: Škoda/VW India (`savwconnect.com`, `prod-savwconnect.com`) and Cerence (`cerenceapi.com`).
- During a Škoda account sign-in, the script also downloads the official app's client keys from the [OpenVW](https://github.com/biswatma/openvw) project on GitHub. Nothing about you is sent there.
- Map buttons pass the parked location to the maps app you chose.
- **Sign out and erase** removes everything the script saved.

If you open an issue, leave out your phone number, SMS codes, VIN, number plate and parked location.

## Development

You need [Node.js](https://nodejs.org) 22. There is nothing to install.

```sh
node --test tests/openWidgetVAG.test.js   # tests, against a fake service
node tools/preview.js                     # preview at http://127.0.0.1:4173
```

The preview runs the real script in Node and draws it in a browser. It is only reachable from your own computer. If you sign in there, the login is kept in memory and is gone when you stop it.

### Adding another car

1. Add its pictures to `widgets/cars/<name>/`: side view facing left, transparent background, 480 pixels wide, cropped to the car. Any height works, because the widget keeps each picture's proportions.
2. Name them after the paint, such as `lava-blue.png` or `lava-blue-black-roof.png`, plus `clear.png` for the clear theme. Facelift pictures start with the year, such as `2026-lava-blue.png`.
3. In the script, add the car to `CARS`, and any new colours to `PAINTS`. The key in `CARS` must be a word in the model name your account reports.
4. Run the tests. They check that every colour has its picture.

Use pictures you have the right to share. Press and dealer photos usually don't qualify.

The car pictures and the images on this page are made by the scripts in `tools/pictures`. [AGENTS.md](AGENTS.md) explains how to run them, along with the project's rules and what we've learned about the car service.

## Credits

How the service works was learned from these MIT-licensed projects:

- [OpenVW](https://github.com/biswatma/openvw) by biswatma
- [CarPulse](https://github.com/CaptainT33mo/skoda-vw-app) by CaptainT33mo
- [Skoda Pitstop](https://github.com/karstenTezuka/skoda-pitstop) by karstenTezuka, a fork of [Pitstop](https://github.com/devtejot/pitstop)

The car pictures are AI-generated, using photos of the real cars as a guide, and then recoloured. They are close, not exact. The code and this README were written with GitHub Copilot.

## Licence

[MIT](LICENSE). Škoda, Kushaq, Slavia, Kylaq and MyŠkoda are trademarks of their owners and are used only to say which cars this works with. The licence does not cover them.
