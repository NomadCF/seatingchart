# Classroom Seating Planner

**Classroom edition 7.3.0** · [Open the planner](https://nomadcf.github.io/seatingchart/) · [Teacher guide](docs/CLASSROOM.md) · [Offline file](dist/Classroom-Seating-Planner.html) · [What changed](CHANGELOG.md)

Pick a student at random, make groups for a lesson, or build a seating chart that matches your classroom. The planner runs in your browser. You can try it without a Google account or a student roster.

![Sample seating chart with 24 fictional students at six tables, a central aisle, a reading area and a searchable roster](docs/classroom/Seating-chart.webp)

## Start with what you need

| I want to… | Start here |
| --- | --- |
| Pick a name or make random groups | Choose **Quick shuffle** on the welcome screen. Paste one name per line and select **Pick one**, **Make groups** or **Random seats**. No password is needed. This temporary list leaves your saved chart alone. |
| Explore a finished classroom | Set a planner password and choose **Try a sample class** in an empty class. Move a table or swap two students. Use the class menu to create a separate class for your roster. |
| Seat my own class | Choose a grid, a room layout or an empty room. In **Students**, paste names or import a roster. On **Seating chart**, choose a student and then a desk, chair or table. **Seat waiting** fills open places while keeping existing assignments. |
| Start a lesson | Open **Teaching tools → Daily tasks** to take attendance, save or compare seating plans, generate seating, switch activity layouts, run station rotations or set up testing. [See all six walkthroughs](docs/CLASSROOM.md#daily-tasks). |

## Make the chart fit your room

1. **Lay out the room.** In **Room designer**, drag in furniture or tap an item and then its destination. Place walls, windows, doors, aisles, teacher space, whiteboards, rugs, plants and lights. **Room views** gives you the Grid and Freeform controls. Use **Room measurements** for a scaled floor plan.
2. **Set up each table.** Choose a shape and 1–16 places. Set the surface height and mark accessible places you have verified in the room. Chairs, seated students and [attached items](docs/CLASSROOM.md#move-a-table-and-its-chairs-together) move and rotate together.
3. **Choose who sits where.** Search by name, ID or grade. Try `grade:5`. Use **Groups & rules** to split a class or an existing group, match teams to table zones and record seating needs. Lock assignments you want to keep.
4. **Check the result.** Use **Review** to find conflicts and students still waiting for a seat. If the room cannot meet every requirement, adjust a placement or the layout before sharing. **Print & share** lets you present the chart or choose the details to include on paper.

## Save, reopen and share safely

- **Keep a backup.** Use a password of at least **8 characters**. A longer passphrase is recommended. Browser autosave belongs to the current browser profile and site. Before switching devices, clearing browser data or moving from 7.2.3, download an encrypted copy from **Save & backup**. Keep the original and use **Open save or backup** to reopen a copy.
- **Work offline.** On the [portable HTML file page](dist/Classroom-Seating-Planner.html), choose **Download raw file** and open the saved file in a desktop browser. A downloaded copy can have separate storage from the hosted app. Online integrations require a connection.
- **Choose the audience.** Review names, notes and labels before printing or sharing. Use Planner Packs to share reusable layouts and settings without the roster. Check free text and any floor-plan images for identifying information.
- **Choose connected services.** Google Drive and Google Classroom are optional. Hosted usage analytics are on by default. To opt out, open **Settings → Google** and clear **Allow anonymous usage analytics on this browser**.

Read the [privacy policy](PRIVACY.md), [data handling guide](DATA-HANDLING.md) and [security policy](SECURITY.md) before using real student records. [Report a bug](https://github.com/NomadCF/seatingchart/issues) using fictional examples. Report security concerns privately.

## Build and test

Use Node.js 24 or newer. The browser tests also use Python 3 to serve the app locally. Run these commands from the repository root.

```sh
npm install
npx playwright install chromium
npm run build
cp dist/Classroom-Seating-Planner.html index.html
npm test
npm run test:browser
```

Edit the [HTML template](src/index.template.html), [styles](src/styles) and [scripts](src/scripts). The [source manifest](src/manifest.json) sets the JavaScript order. The [build](tools/build-single-file.mjs) creates the portable file. Copy it to [index.html](index.html) for GitHub Pages and commit both outputs.

[Release checks](tools/validate-release.mjs) validate the build, versions, schemas, install assets and local documentation links. The [browser suite](tests/browser) covers desktop and emulated mobile Chromium, including controls recorded in 7.2.3. GitHub Actions runs [build checks](.github/workflows/ci.yml) on pushes and pull requests to `main`, [browser tests](.github/workflows/full-browser-regression.yml) daily or on demand, and [packaging](.github/workflows/release.yml) for version tags or manual runs.

| Reference | Files |
| --- | --- |
| Deployment | [Google OAuth and Picker](docs/OAUTH_DEPLOYMENT.md) · [Accessibility checklist](docs/WCAG-2.2-AA-AUDIT.md) |
| Saved data | [Planner schema 13](schemas/planner-v13.schema.json) · [Encryption envelope 3](schemas/envelope-v3.schema.json) |
| Exchange formats | [Roster import](schemas/roster-import-v1.schema.json) · [Planner Packs](schemas/planner-pack-v1.schema.json) |
| Project | [Release history](CHANGELOG.md) · [MIT license](LICENSE) |
