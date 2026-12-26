# Features that a publisher can switch

A module can declare features: switches and small values that its publisher sets from outside, without a new version. They are for publishers who manage installations by agreement.

**Lozema itself has none.** The core never reads a feature, and nothing here can name it. Without the setting `Management` nobody outside can change anything, no server is asked, and every feature has the value that the module brings.

## Declare and read

```json
"features": [
  { "key": "new-board", "kind": "switch", "name": { "ar": "اللوحة الجديدة", "en": "New board" }, "default": false },
  { "key": "most-rows", "kind": "number", "name": { "ar": "أكثر الصفوف", "en": "Most rows" }, "default": 20, "least": 1, "most": 100 },
  { "key": "look", "kind": "choice", "name": { "ar": "الشكل", "en": "Look" }, "default": "list", "choices": ["list", "cards"] }
]
```

```csharp
if (context.Features.IsOn("new-board"))
    return await DrawBoardAsync(request, context, cancellationToken);
var most = (int)context.Features.Number("most-rows");
```

| Kind | Read with | Value |
| --- | --- | --- |
| `switch` | `IsOn` | `true` or `false` |
| `number` | `Number` | Between `least` and `most`, when they are given |
| `text` | `Text` | At most 1000 letters. It comes from outside: encode it like any other text |
| `choice` | `Text` | One of `choices` |

`ToJson()` gives all of them to a script. The values are for the company of the call and do not change while it runs.

- A module must work with every value that fits, at any moment. Test both sides of each switch: `host.SetFeatures(new() { ["new-board"] = true })`.
- Name a feature so that an administrator understands it. The page `/modules` shows each one with its value.
- Take a feature out when everybody has it. What a configuration still says about it is ignored then.
- A feature is not a license and not a right. Ask for rights with `context.Caller.Has`.

## Manage an installation

The owner of the server writes this into its settings. No page can do it.

```json
"Management": {
  "Publishers": {
    "Acme": {
      "Installation": "8c1f0c5e-6f0e-4d59-9a55-0f1d5d1c2b7e",
      "Key": "-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----",
      "Address": "https://config.example.com/{installation}.json"
    }
  }
}
```

| Setting | Meaning |
| --- | --- |
| The name, here `Acme` | The one of this publisher in `Modules:TrustedPublishers` or `Modules:IsolatedPublishers`. It can set features only in packages that this publisher signed. |
| `Installation` | The name that the publisher gave this installation: 8 to 100 letters, digits and hyphens. Use a random one, because whoever knows the address can read the file. |
| `Key` | The public key for configurations. Better not the key of the packages, which should be used rarely. |
| `Access` | The access token that the publisher gave this server, if it asks for one. A secret, like the one of [updates](updates.md#settings). It goes to `Address` only, not along with a redirect |
| `Address` | Asked every 15 minutes. The request holds the name of the installation, and the token if there is one. Without an address somebody brings the file: `Lozema.Admin take-configuration Acme file.json` |

Whoever can sign with this key can change how the modules of this publisher work here. Take the publisher out of `Management` to end that; at the next start all features have their own values again.

## What a configuration can and cannot do

| It can | It cannot |
| --- | --- |
| Give a declared feature a value that fits | Name the application, or a module of another publisher |
| Do that for some companies, for groups of them, for a percentage, or for a time | Install, update, stop or remove a module |
| Switch a feature off in an emergency | Give anybody a right, or let a module reach another server |
| | Bring a program: it holds values, and the module decides what they mean |

A file is taken only when the key signed it, when it is for this installation, and when its version is larger than the one that is here. So an old file cannot be played back, nor one of another customer. The signature is checked again each time a file is read from the database.

**Without a connection** the last good configuration stays in use, also after a restart. Schedules go on by the clock of the server. When a configuration has `expires` and that moment passes, every feature gets its own value back, except those that were switched off in an emergency: they stay off.

The page `/modules` shows, for each module with features, the value for this company, where it comes from, and the last 20 configurations with what changed. Each change is in the audit log as **Features changed by the publisher**. The job **Features of modules** shows when the server last asked.

## The file

This is what a publisher makes. `ManagedConfiguration` in `Lozema.Modules` writes, checks and signs it: `ManagedConfiguration.For(installation, version, created) with { … }` and `ToArray(privatePem)`. The tool with which a publisher manages many installations is not part of this repository.

```json
{
  "kind": "lozema-configuration-1",
  "installation": "8c1f0c5e-6f0e-4d59-9a55-0f1d5d1c2b7e",
  "version": 12,
  "created": "2027-01-10T09:00:00Z",
  "expires": "2027-07-10T09:00:00Z",
  "notes": { "ar": "اللوحة الجديدة لربع الشركات", "en": "The new board for a quarter of the companies" },
  "groups": { "beta": [2, 5] },
  "features": [
    {
      "module": "acme.tasks", "feature": "new-board", "value": false,
      "rules": [
        { "value": true, "groups": ["beta"] },
        { "value": true, "percent": 25, "from": "2027-02-01T00:00:00Z" }
      ]
    },
    { "module": "acme.tasks", "feature": "most-rows", "isDisabled": true }
  ]
}
```

This text goes as base64 into `content` of the file, beside its `signature`, as in a [list of releases](updates.md#publish-a-version).

| Field | Meaning |
| --- | --- |
| `version` | Larger with every change |
| `restores` | For the way back: a **new** version with the values of an older one, and the number of that one, which administrators see. A server never goes to a smaller number. |
| `value` | For everybody whom no rule fits |
| `rules` | The first one that fits counts. All its conditions must hold; for `companies` and `groups` it is enough to be in one of both. |
| `percent` | Of companies, not of people, so that everybody in a company sees the same. A company that has the feature keeps it when the number grows. With one company in each installation this is a percentage of installations. |
| `from`, `until` | From this moment, and before that one |
| `isDisabled` | Emergency: a switch is off, anything else has its default, whatever the rules say |

The largest file has 1 MB and 2000 features. A server takes an emergency at its next question, within 15 minutes, or at once with **Look for updates**.

## When something fails

| What you see | What to do |
| --- | --- |
| "could not be asked" on `/modules` | The reason stands behind it. Nothing changed: the last good configuration is in use. |
| "is not newer than version …" | The publisher must sign a larger version, also to go back. |
| "is not signed with the key of this publisher" | The key in the settings is not the one that signs. With a new key the versions begin again at any number. |
| A wrong value was sent | The publisher sends a new version. Until then, take the publisher out of `Management` and restart. |

The migration `202612240530` makes the tables `ModuleConfigurations` and `ModuleManagement`. Going back before it removes them, and all features have their own values. They are in the usual backup. A server restored from a backup takes the newest configuration at its next question.
