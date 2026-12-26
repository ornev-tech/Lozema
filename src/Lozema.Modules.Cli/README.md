# lozema-module

Starts a new Lozema module, checks it, and makes and signs its package.

```sh
lozema-module new acme.tasks          # a folder with the module and its tests
lozema-module pack acme.tasks         # acme.tasks-0.1.0.lzmod
lozema-module keys acme               # a pair of keys to sign with
lozema-module sign acme.tasks-0.1.0.lzmod --key acme.private.pem
lozema-module check acme.tasks-0.1.0.lzmod --key acme.public.pem
lozema-module release acme.tasks-0.1.0.lzmod --key acme.private.pem    # writes the signed releases.json that servers ask for
```

`lozema-module help` lists everything. The guide is in `docs/modules/` of the [repository](https://github.com/Lozema/Lozema).
