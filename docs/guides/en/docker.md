# Install with Docker

One command brings Lozema with its database to any computer or server that has Docker. Nothing else has to be installed.

```sh
curl -fsSL https://raw.githubusercontent.com/Lozema/Lozema/develop/deploy/docker/install.sh | sh
```

It ends with the address, `http://localhost:5000`, and with the password of the user `admin`. **The password is shown once**, so keep it.

You need [Docker](https://docs.docker.com/get-docker/) 25 or newer with `docker compose`, and 4 GB of free space. The command downloads a ready image of the newest tested state, for Intel, AMD and ARM, such as a Mac with an Apple chip. When there is none, your computer builds it, which takes some minutes. On Windows run the command in the terminal of WSL.

## Options

Write them after `sh -s --`:

```sh
curl -fsSL https://raw.githubusercontent.com/Lozema/Lozema/develop/deploy/docker/install.sh | sh -s -- --demo --port 8000
```

| Option | What it does |
| --- | --- |
| `--demo` | Adds 500 invented people, 68 products and 520 orders. Only for trying it out |
| `--port 8000` | Another port than 5000 |
| `--domain office.example.com` | For a server: HTTPS under this name |
| `--version develop` | Another branch or tag |
| `--folder ~/lozema` | Where its settings stand |

It remembers them, so an update needs none.

## On a server, for other people

Without `--domain` only the computer itself can open Lozema. With it, everybody can, over HTTPS:

1. Point the name to the server at your domain provider.
2. Open the ports 80 and 443. Nothing else may use them.
3. Run the command with `--domain office.example.com`.

The certificate is free, and it renews itself. Do not add `--demo` on a server with real people.

After the first sign-in the administrator sets up a second step: a code from an app on the phone. Keep the recovery codes that the page shows. If the phone and the codes are lost, turn the step off on the server:

```sh
cd ~/lozema
docker compose exec lozema ./Lozema.Admin second-step-off admin
```

## Update

Run the same command again. Data, passwords and options stay, and the database follows by itself. Make a copy first:

```sh
cd ~/lozema
docker compose exec -T database pg_dump -U postgres -Fc lozema > lozema.dump
```

## Modules

Lozema takes only modules of publishers that its settings name. Write the public key into `~/lozema/settings.env`, with your name instead of `Acme`, and run the command of the installation again:

```sh
printf 'Lozema_Modules__TrustedPublishers__Acme="%s"\n' "$(cat acme.public.pem)" >> ~/lozema/settings.env
```

A module of a trusted publisher can do everything that the application can. For the others there is `IsolatedPublishers`, see [Modules that you do not trust](../../modules/isolation.md). How to write one: [Start here](modules.md).

## Stop and remove

All of them in the folder `~/lozema`:

| You want to | Command |
| --- | --- |
| See what it says | `docker compose logs lozema` |
| Stop it | `docker compose stop` |
| Start it again | `docker compose start` |
| Remove it and keep the data | `docker compose down` |
| Remove it **with all data**. Nothing brings it back | `docker compose down --volumes`, then delete the folder |

The folder holds the passwords of the database in `.env`. Without this file the data cannot be opened, so keep a copy of it in a safe place.
