# Guide for AI assistants and contributors

Read [README.md](README.md) first for what the widget does, its settings and its limits. This file covers what the code and README don't say.

## Rules

- **Never push to `main`.** Work on a branch and open a pull request. The owner merges it, with **Squash and merge**. Once it is merged, start a new branch from the updated `main`.
- **Never commit or print personal data**: phone numbers, SMS codes, VINs, number plates, tokens, locations, or a real car's trips and odometer readings. Tests and pictures use made-up data.
- **Keep it read-only.** No locking, AC or engine start.
- **Never retry a sign-in or SMS request automatically.** The service limits them, and a refused request can mean waiting a long time.
- Keep the widget to one script with no dependencies and no server. Scriptable cannot load npm packages.
- Change the README when behaviour, settings or limits change.
- Use car pictures you have the right to share, not press or dealer photos.

## Layout

| Path | Contents |
|---|---|
| `widgets/openWidgetVAG.js` | The whole widget. `SETTINGS` is at the top, `CARS` lists the cars; sections are marked with `// -----` lines |
| `widgets/cars/<car>/` | Car pictures, made by `tools/pictures/recolour.js` |
| `tests/openWidgetVAG.test.js` | Tests that run the real script against a fake service |
| `tools/preview.js`, `preview.html` | PC preview |
| `tools/scriptable.js` | Stand-ins for the Scriptable APIs, used by the tests and the preview |
| `tools/pictures/` | Picture tools. The only folder that needs `npm install` |
| `CHANGELOG.md` | What changed in each version. Becomes the release notes |
| `.github/workflows/release.yml` | Runs the tests on pull requests, and publishes releases |

If the script starts using another Scriptable API, add it to `tools/scriptable.js` too.

The saved data is still named `kushaq.*`, from when that was the only car. Renaming it would sign everyone out.

## Checking a change

```sh
node --test tests/openWidgetVAG.test.js
node tools/preview.js
```

The preview reloads the script on every run, so edits don't lose the sign-in. It only approximates an iPhone: fonts, spacing and home-screen icon sizes differ. Ask the owner to try layout changes on the phone before merging.

## Releasing

Versions are `vMajor.Minor`, compared as numbers, so v1.10 is newer than v1.9.

| Change | Version |
|---|---|
| New feature, design or car | Next major: v1.3 → v2.0 |
| Bug fix, or a corrected picture or colour | Next minor: v1.0 → v1.1 |
| README, tests or tools only | No release |

To release, change `VERSION` in the script and add a matching `## vX.Y` section at the top of `CHANGELOG.md`, in the same pull request. Write it for people who use the widget. A test checks that the two agree.

Merging that pull request publishes the release, so the change must be ready for everyone. To collect several changes into one release, leave `VERSION` alone until the last one. Don't add changelog sections for versions that aren't being released yet.

- Don't create tags or releases by hand. The workflow skips a version whose tag exists.
- Never rename the release files, `OpenWidget.VAG.zip` and `openWidgetVAG.js`. The README links to the ZIP by name.
- A published version is never changed. Fix it with a new minor version.

## The car service

It is private and undocumented. What is known comes from the projects credited in the README and from one real car.

- There are three ways in, stored as the session's `route`: `dongle` (Škoda account), `dongle-code` (the car service's own SMS code) and `esim` (factory eSIM, **never tested on a real car**).
- Dongle trips use seconds for dates and metres for distance. eSIM trips use milliseconds and kilometres.
- A trip query must cover less than 30 days, so the script asks for 29. Older trips are available through earlier date ranges.
- A trip seems to be listed about 30 minutes after it ends. The live reading can be newer.
- `-9999` means "no reading".
- The paint colour comes only from the Škoda account. The model year comes from both services.
- Several widgets can renew the same login at once. The second one must wait and reuse the first one's result, or the owner is signed out. There is a test for this.

## Range and km/l

The car sends only a fuel percentage: no litres, km/l or range. These choices came from about three months of real trips, and the simpler versions all gave wrong answers:

| Choice | Why |
|---|---|
| Ignore readings above 95% | The gauge sticks near 100% for about 150 km after a refuel. Counting those kilometres made the range go *up* while driving |
| Compare levels across trips, not only within them | The gauge often drops while the car is parked |
| 0.4 litres per 1% on the Kushaq, not 50 ÷ 100 | One measured refuel. The tank holds more fuel above the gauge's 100% |
| 0.36 on the Slavia and Kylaq | Not measured. The same share of their 45-litre tank |
| Four weeks, not one | The gauge moves in 2-3% steps. One old trip leaving a seven-day window moved the range by over 100 km |
| Odometer, not the trip's own distance | The two disagree by several kilometres on some trips |
| After a refuel, count from the start of that trip | Where the refuel happened is unknown, and this keeps the range on the low side |

Readings below about 35% have not been checked. More measured refuels would improve `litresPerPercent`.

Km/l is worked out when drawing, not when reading the car, because it depends on which car it is and that can be learned later.

## Cars of different shapes

- Never stretch a picture. Use `addPicture`, which takes the height from the picture, and `widthWithin` where height is what limits it.
- The Slavia is longer and lower than the Kushaq, and the Kylaq shorter. `scale` shows that where there is room; elsewhere they are all the same width and any spare height goes to the gaps.
- A car without a facelift has only the `old` shape in `CARS`, and its menu leaves out **Shape**.
- Some Kylaq colours were only sold with a black roof. List those under `blackRoof` only.
- Check every design with every car, at 375, 393 and 430 points wide. The preview has a **Car** menu, and `/sample` takes a `screen` width.

## iPhone and Scriptable quirks

- Large home-screen icons make widgets bigger than the usual sizes, and a script can't detect it. Anything that must reach the edges has to stretch; don't use fixed widths.
- A flexible spacer keeps about 8 points, even when it looks as if it should shrink to nothing.
- Small widgets have a single tap area. Only medium and large ones can have separate buttons.
- Tapping always opens Scriptable first. The official app has no link, so it is opened through an Apple Shortcut.
- iOS decides when widgets refresh, whatever `refreshMinutes` says.
- CarPlay shows the small widget, for viewing only.
- In the `clear` theme iOS turns everything white, so meaning can't depend on colour.

## Not confirmed on a real iPhone or car

- Lock Screen widgets, and tapping the Find car, Directions, Fuel and Refresh buttons
- eSIM cars
- How Škoda's account describes two-tone (black roof) paint
- Any car other than one pre-facelift Kushaq. For the Slavia and Kylaq that includes the model name the service reports, their colours and their fuel figures

Remove items from this list once someone confirms them.

## Pictures

```sh
cd tools/pictures
npm install
node recolour.js        # paints source/*.png in every colour, into widgets/cars
node readme-images.js   # redraws docs/*.png from the preview's sample data
```

- The master pictures in `source/` are AI-generated. `recolour.js` finds the paint using hand-drawn outlines, so a new master picture needs new outlines.
- `recolour.js` gives identical pictures every time. If a picture changes unexpectedly, something is wrong.
- `readme-images.js` shows the current time, so its pictures always differ, except `hero.png`. That one is laid out in `phones.js` and needs Windows for its icons. Only commit them when the design or sample data has changed.
