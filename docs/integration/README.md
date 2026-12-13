<!-- markdownlint-disable MD013 -->

# Integrating the Contract, DTaaS and the Kits

This guide shows, file by file, how the three parts fit together: the contract in this repository, the DTaaS web client that hosts extensions and the kits that add domain pages. It ends with the commands that check that the parts stay apart.

## Where Each Part Lives

| Part | Repository | Branch or pull request | Folder |
| :--- | :--- | :--- | :--- |
| Contract `@into-cps-association/dtaas-extensions` | [dtaas-extensions](https://github.com/INTO-CPS-Association/dtaas-extensions) | [PR #4](https://github.com/INTO-CPS-Association/dtaas-extensions/pull/4), branch `feat/transport-without-broker-url` | [`src/`](../../src) |
| hello-kit | dtaas-extensions | the same pull request | [`kits/hello-kit/`](../../kits/hello-kit) |
| soil-kit | dtaas-extensions | the same pull request | [`kits/soil-kit/`](../../kits/soil-kit) |
| bim-kit | dtaas-extensions | the same pull request | [`kits/bim-kit/`](../../kits/bim-kit) |
| Extension host in the client | [DTaaS](https://github.com/INTO-CPS-Association/DTaaS) | [PR #1965](https://github.com/INTO-CPS-Association/DTaaS/pull/1965), branch `feat/extension-skeleton` | [`client/src/extension/`](https://github.com/INTO-CPS-Association/DTaaS/tree/feat/extension-skeleton/client/src/extension) |
| Visualisation core in the client | DTaaS | the same pull request | [`client/src/viz/`](https://github.com/INTO-CPS-Association/DTaaS/tree/feat/extension-skeleton/client/src/viz) |
| Copy of the contract in the client | DTaaS | the same pull request | [`client/dtaas-extensions/`](https://github.com/INTO-CPS-Association/DTaaS/tree/feat/extension-skeleton/client/dtaas-extensions) |

The contract defines types, schemas and helpers and nothing else. A kit implements `DtaasExtension` and uses `HostServices`. The client implements `HostServices` and loads `DtaasExtension` objects. Neither side imports the other: both import only the contract.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/1-contract-interfaces-dark.png">
  <img alt="The interfaces of the contract: DtaasExtension, which a kit implements, and HostServices, which the client implements" src="images/1-contract-interfaces-light.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/2-where-each-side-lives-dark.png">
  <img alt="Where each side lives: the contract and the kits in dtaas-extensions, the host in the DTaaS client" src="images/2-where-each-side-lives-light.png">
</picture>

## Step 1: Build and Test the Contract

In a checkout of this repository:

```bash
yarn install --frozen-lockfile --ignore-scripts
yarn lint && yarn typecheck && yarn test:coverage
yarn build                         # writes dist/
```

| File | What it gives the other two parts |
| :--- | :--- |
| [`src/extension/extension.types.ts`](../../src/extension/extension.types.ts) | `DtaasExtension`: id, routes, navigation, `digitalTwinTabs`, `assetPreviews`, reducer, config, `setup`, `visualisation` |
| [`src/extension/defineExtension.ts`](../../src/extension/defineExtension.ts) | `defineExtension`, which a kit calls once in `src/dtaas/index.ts` |
| [`src/extension/validateExtension.ts`](../../src/extension/validateExtension.ts) | Checks one extension and never throws. The host passes its reserved ids |
| [`src/extension/extensionConfig.ts`](../../src/extension/extensionConfig.ts) | `readExtensionConfig`, `isExtensionDisabled` and the `env.js` key names |
| [`src/host/hostServices.types.ts`](../../src/host/hostServices.types.ts) | `HostServices`: `auth`, `library`, `contents`, `git`, `ui`, `logger`, `settings`, `config`, `signals`, `viz` |
| [`src/host/HostProvider.tsx`](../../src/host/HostProvider.tsx) | `HostProvider` and `useHost()`, the only way a kit page reaches the host |
| [`src/schema/`](../../src/schema) | The zod schema of `visualisation.json` and `readVisualisationAsset` |
| [`src/deploy/index.ts`](../../src/deploy/index.ts) | `kitBuildConfig` (the Vite settings of a deployed bundle) and `SHARED_MODULES` |
| [`src/testing/`](../../src/testing) | Fake host services, so a kit is tested with no DTaaS installation |

## Step 2: Put the Contract Into the Client

The package is not on npm yet, so the client holds a copy of `src/` in [`client/dtaas-extensions/`](https://github.com/INTO-CPS-Association/DTaaS/tree/feat/extension-skeleton/client/dtaas-extensions) and links it in [`client/package.json`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/package.json):

```json
"@into-cps-association/dtaas-extensions": "link:./dtaas-extensions"
```

A change to the contract is made here first and then copied:

```bash
rsync -a --delete <dtaas-extensions>/src/ <DTaaS>/client/dtaas-extensions/src/
cd <DTaaS>/client
yarn test:dtaas-extensions          # the contract's own tests, against the copy
```

Once the package is published, the copy and the `link:` line are replaced by a version from npm. Nothing else in the client changes.

## Step 3: Build a Kit

Every kit is a project of its own, with its own `package.json`, tests and lockfile. Inside this repository, `yarn contract` installs the contract from the root of the checkout.

```bash
cd kits/hello-kit                  # or soil-kit, bim-kit
yarn install --frozen-lockfile --ignore-scripts
yarn contract                      # builds and installs the contract at ../../
yarn lint && yarn typecheck && yarn test
yarn build:kit                     # writes dist/deploy/<id>/index.js
```

`yarn build:kit` runs the kit's `vite.config.ts`, which calls `kitBuildConfig` with the id from `dtaas.id` in its `package.json`. The result is one classic script that takes React, the router, MUI, zod and the contract from the client (`SHARED_MODULES`) and bundles everything else.

| Kit | Entry | Bundle | Id |
| :--- | :--- | :--- | :--- |
| hello-kit | [`kits/hello-kit/src/dtaas/index.ts`](../../kits/hello-kit/src/dtaas/index.ts) | `dist/deploy/hello/index.js` | `hello` |
| soil-kit | [`kits/soil-kit/src/dtaas/index.ts`](../../kits/soil-kit/src/dtaas/index.ts) | `dist/deploy/soil/index.js` | `soil` |
| bim-kit | [`kits/bim-kit/src/dtaas/index.ts`](../../kits/bim-kit/src/dtaas/index.ts) | `dist/deploy/bim/index.js` (about 6 MB, with three.js and web-ifc) | `bim` |

## Step 4: Place the Bundle Next to `env.js`

The client loads a bundle only from `extensions/<id>/<file>.js` on its own origin, in the same folder that serves `env.js`:

```text
<client root>/
├── env.js
└── extensions/
    ├── hello/index.js
    ├── soil/index.js
    └── bim/index.js
```

| Where the client runs | The folder |
| :--- | :--- |
| `yarn develop` in `client/` | `client/public/` (`client/public/env.js` is already there) |
| The `intocps/dtaas-web` image | Mount a host folder such as `./extensions` at `/dtaas/client/build/extensions` |

The folder name must equal the id the bundle declares. A bundle in `extensions/wind/` that declares `bim` is refused.

## Step 5: Configure `env.js`

All keys are optional. An empty or missing key means that feature is off, so a client with none of them shows only the core pages.

```js
window.env = {
  // ...the existing keys of the client...
  REACT_APP_EXTENSIONS_DEPLOYED:
    'extensions/hello/index.js,extensions/soil/index.js,extensions/bim/index.js',
  REACT_APP_EXT_HELLO_GREETING: 'Hello from hello-kit',
  REACT_APP_EXT_SOIL_TWIN: 'hallway_plant',
  REACT_APP_EXT_BIM_MODELS_DIRECTORY: 'common/models',
  REACT_APP_VIZ_SIGNALS_URL: 'https://foo.com/signals',
  REACT_APP_VIZ_ALLOWED_ORIGINS: '',
};
```

| Key | Read by | Meaning |
| :--- | :--- | :--- |
| `REACT_APP_EXTENSIONS_DEPLOYED` | [`client/src/extension/deployedExtensions.ts`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/src/extension/deployedExtensions.ts) | Bundles to load at start, separated by commas, in menu order |
| `REACT_APP_EXTENSIONS_DISABLED` | [`client/src/extension/createExtensionHost.ts`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/src/extension/createExtensionHost.ts) | Ids of compiled-in extensions to hide. The client compiles in none |
| `REACT_APP_EXT_<ID>_<NAME>` | The kit, through `host.config(schema)` | A setting of one kit. A kit cannot read another kit's keys |
| `REACT_APP_VIZ_SIGNALS_URL` | [`client/src/viz/createCore.ts`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/src/viz/createCore.ts) | The signals gateway. The user's token goes only to an `https` address, or to an `http` one on the client's own origin or on `localhost` |
| `REACT_APP_VIZ_ALLOWED_ORIGINS` | [`client/src/extension/allowedOrigins.ts`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/src/extension/allowedOrigins.ts) | Other origins a `visualisation.json` may load images and embedded pages from |

To make the browser refuse a bundle that changed after it was installed, add its SHA-384 hash to the entry:

```bash
openssl dgst -sha384 -binary extensions/soil/index.js | openssl base64 -A
# REACT_APP_EXTENSIONS_DEPLOYED: 'extensions/soil/index.js#sha384-<hash>'
```

## Step 6: What Happens When the Client Starts

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/3-how-a-kit-starts-dark.png">
  <img alt="How a kit starts: env.js lists the bundle, the client loads it, registers the extension, mounts its routes and calls setup" src="images/3-how-a-kit-starts-light.png">
</picture>

Each step and the client file that does it, all under [`client/src/`](https://github.com/INTO-CPS-Association/DTaaS/tree/feat/extension-skeleton/client/src):

| Order | File | What it does |
| :--- | :--- | :--- |
| 1 | `index.tsx` | Calls `prepareDeployedExtensions(window.env)` before importing the other client modules, because the store and the routes read the registry when they are imported |
| 2 | `extension/deployedExtensions.ts` | Splits `REACT_APP_EXTENSIONS_DEPLOYED`, refuses any entry that is not `extensions/<id>/<file>.js`, fills `DTAAS_SHARED` with the client's React, router, MUI, zod and contract, then adds one `<script>` per bundle, in order |
| 3 | The bundle | Registers `{ extension }` on `DTAAS_EXTENSIONS` under its id |
| 4 | `extension/extensionRegistry.ts` | Joins the compiled-in list of `extensions.ts` (empty) and the deployed ones |
| 5 | `extension/createExtensionHost.ts` | Drops disabled ids, runs `validateExtension` with the ids of `extension/reservedExtensionIds.ts`, refuses duplicate ids, anchor kinds, presets and substrates. It then merges routes, menu items, Digital Twins tabs and Library previews |
| 6 | `extension/hostServices.ts` | Builds one `HostServices` per extension, so `config()` reads only that extension's `REACT_APP_EXT_<ID>_*` keys |
| 7 | `extension/extensionState.ts` | Mounts each extension's `reducer` at `state.ext.<id>` |
| 8 | `routes.tsx` | Adds each extension route behind `PrivateRoute`, wrapped by `route/extension/ExtensionPage.tsx` in a `HostProvider` |
| 9 | `extension/startExtensions.ts` | Calls each extension's `setup(host)` once. A failure is logged for that extension and the client carries on |

A bundle that fails to load, registers nothing or declares another id than its folder is reported in the browser console and left out. The other extensions still start.

### Routes and Places an Extension Fills

| What the kit declares | Where it appears in the client | Mounted by |
| :--- | :--- | :--- |
| `routes: [{ path: '' }]` | `/<id>/*` | `mountPath` in `extension/createExtensionHost.ts` and `routes.tsx` |
| `routes: [{ path: 'models/:model' }]` | `/<id>/models/:model` | the same |
| `navigation` | The side menu, after the core items, sorted by `order` | `createExtensionHost.ts` and `page/MenuItems.tsx` |
| `digitalTwinTabs` | A tab on the Digital Twins page, shown when `applies(twin)` is true | `route/extension/DigitalTwinTabPage.tsx` |
| `assetPreviews` | `/library/preview?file=<path>` for the file suffixes it names | `route/extension/AssetPreviewPage.tsx` |
| `reducer` | `state.ext.<id>` | `extension/extensionState.ts` |
| `visualisation` (substrates, anchor kinds, presets) | The Visualise tab of a twin that has a `visualisation.json` | `viz/` |

An id may not be a core route or a host state key: `config`, `library`, `digitaltwins`, `automation`, `account`, `workbench`, `preview`, `insights`, `ext` and `viz`.

## Step 7: Each Kit

The screenshots come from one build of the client of PR #1965, served with a different `env.js` for each case.

### No Kit

`REACT_APP_EXTENSIONS_DEPLOYED` is empty. The menu has only the core pages and `/hello` is not a page.

![The Library with no kit: only the core menu items](images/1-no-kit-library-light.png)

![The address /hello with no kit: This Page Does Not Exist](images/1-no-kit-hello-light.png)

### hello-kit

```js
REACT_APP_EXTENSIONS_DEPLOYED: 'extensions/hello/index.js',
REACT_APP_EXT_HELLO_GREETING: 'Hello from hello-kit',
```

| File in the kit | Role |
| :--- | :--- |
| [`src/dtaas/index.ts`](../../kits/hello-kit/src/dtaas/index.ts) | Id `hello`, route `''`, menu item Hello at `/hello`, order 100 |
| [`src/dtaas/config.ts`](../../kits/hello-kit/src/dtaas/config.ts) | Schema of `REACT_APP_EXT_HELLO_GREETING` |
| [`src/dtaas/pages/HelloPage.tsx`](../../kits/hello-kit/src/dtaas/pages) | The page, which reads the user and the greeting through `useHost()` |

![The Hello page added by hello-kit](images/2-hello-kit-hello-light.png)

### bim-kit

```js
REACT_APP_EXTENSIONS_DEPLOYED: 'extensions/bim/index.js',
REACT_APP_EXT_BIM_MODELS_DIRECTORY: 'common/models',   // optional, this is the default
REACT_APP_EXT_BIM_STALE_AFTER_S: '600',                 // optional
```

Put IFC files in the library folder the first key names. The page converts IFC to GLB in the browser.

| File in the kit | Role |
| :--- | :--- |
| [`src/dtaas/index.ts`](../../kits/bim-kit/src/dtaas/index.ts) | Id `bim`, routes `''` and `models/:model`, menu item Buildings at `/bim`, order 20, the `aec` substrate |
| [`src/dtaas/config.ts`](../../kits/bim-kit/src/dtaas/config.ts) | Schema of `MODELS_DIRECTORY` and `STALE_AFTER_S` |
| [`src/dtaas/anchors.ts`](../../kits/bim-kit/src/dtaas/anchors.ts) | The `ifc-guid` anchor kind |
| [`src/dtaas/converters.ts`](../../kits/bim-kit/src/dtaas/converters.ts) | The `bim.ifc-to-glb` converter |

![The Building Models page added by bim-kit](images/3-bim-kit-bim-light.png)

### soil-kit

```js
REACT_APP_EXTENSIONS_DEPLOYED: 'extensions/soil/index.js',
REACT_APP_EXT_SOIL_TWIN: 'hallway_plant',
```

Place [`examples/visualisation.json`](../../kits/soil-kit/examples/visualisation.json) as `visualisation.json` in the twin's folder, both in the user's workspace and committed in GitLab. Live readings also need the signals gateway (`REACT_APP_VIZ_SIGNALS_URL`) and the tables of [`services/`](../../kits/soil-kit/services) in `dtaas-services`. Both are in DTaaS draft pull requests (#1919 to #1924), so the page shows "No connection" until they are merged.

| File in the kit | Role |
| :--- | :--- |
| [`src/dtaas/index.ts`](../../kits/soil-kit/src/dtaas/index.ts) | Id `soil`, route `''`, menu item Soil at `/soil`, order 110, the soil-profile substrate |
| [`src/dtaas/config.ts`](../../kits/soil-kit/src/dtaas/config.ts) | Schema of `REACT_APP_EXT_SOIL_TWIN` |
| [`services/kit.json`](../../kits/soil-kit/services/kit.json) | The kit folder for `dtaas-services`, copied to `config/kits/soil/` |

![The Soil page added by soil-kit](images/4-soil-kit-soil-light.png)

### All Three Kits

```js
REACT_APP_EXTENSIONS_DEPLOYED: 'extensions/hello/index.js,extensions/bim/index.js,extensions/soil/index.js',
```

The menu sorts the items by `order`: Buildings (20), Hello (100), Soil (110).

![The Library with all three kits: Buildings, Hello and Soil in the menu](images/5-all-kits-library-light.png)

## Checking That the Parts Stay Apart

Each command below prints nothing, or exits with status 1 from `grep`, when the parts are apart. They were run on PR #1965 at `6bfd59f3` and PR #4 at `4d050e3`.

| Claim | Command | Result |
| :--- | :--- | :--- |
| The client code imports no kit | `grep -rnE "(from\|import\()\s*'[^']*(bim\|soil\|hello)-kit" client/src client/test --include='*.ts' --include='*.tsx'` | No match |
| The client depends on no kit | `grep -n "kit\"" client/package.json` | No match. The only extension dependency is `link:./dtaas-extensions` |
| The client compiles in no extension | [`client/src/extensions.ts`](https://github.com/INTO-CPS-Association/DTaaS/blob/feat/extension-skeleton/client/src/extensions.ts) | `const extensions = []` |
| The copy of the contract equals the contract | `diff -rq client/dtaas-extensions/src <dtaas-extensions>/src` | Identical |
| The copy imports nothing from the client | `grep -rnE "from '(\.\./){2,}\|from '(route\|extension\|viz\|util\|store)/" client/dtaas-extensions/src` | No match |
| The host and the core do not reach into pages | `grep -rnE "from '(\.\./)*route/" client/src/extension client/src/viz client/src/util` | No match |
| The contract imports no kit | `grep -rnE "(from\|import\()\s*'[^']*(kits/\|-kit)" src` | No match |
| No kit imports another kit or leaves its folder | `grep -rnE "(from\|import\()\s*'[^']*((hello\|soil\|bim)-kit\|\.\./\.\./\.\./)" kits/<kit>/src` | No match for each kit |
| Each kit imports only the contract and libraries | the package names imported by `kits/<kit>/src` | hello: contract, react, zod. soil: the same and MUI. bim: the same, react-dom, react-router-dom, three and web-ifc |

Each part also passes its own checks alone:

| Part | Commands | Result at the heads above |
| :--- | :--- | :--- |
| Contract | `yarn lint`, `yarn typecheck`, `yarn test:coverage`, `yarn build` | 498 tests, 99.89% of lines |
| hello-kit | `yarn lint`, `yarn typecheck`, `yarn test`, `yarn build:kit` | 10 tests |
| soil-kit | the same | 114 tests |
| bim-kit | the same | 516 tests |
| Client | `yarn build`, `yarn test:unit`, `yarn test:int`, `yarn test:dtaas-extensions` | 1210 unit, 142 integration and 498 contract tests |

## When Something Does Not Appear

| Console message, after `Extension <id> is not loaded:` | Cause |
| :--- | :--- |
| `REACT_APP_EXTENSIONS_DEPLOYED accepts only extensions/<id>/<file>.js, with an optional #sha384-<hash>` | The entry is a web address, has another shape or another hash than SHA-384 |
| `/extensions/<id>/index.js could not be loaded` | The file is missing, or its hash does not match the one in `env.js` |
| `extensions/<id>/index.js registered no extension` | The file is not a bundle built with `kitBuildConfig` |
| `extensions/<id>/index.js declares the id <other>, not <id>` | The folder name and the kit's id differ |
| `disabled by REACT_APP_EXTENSIONS_DISABLED` | The id is listed in that key |

A kit whose `setup` throws is still listed. Its own logger writes `Setup failed: <reason>`, often because a required `REACT_APP_EXT_<ID>_*` key is missing.

With `REACT_APP_VIZ_SIGNALS_URL` set, the configuration check of the client (`/config/developer`) also requests `<REACT_APP_VIZ_SIGNALS_URL>/health`.
