# Trickster

An online trick-taking card game for 3–6 players: bid how many tricks you'll
take, then take exactly that many. Play it at
[trickster.appleschorle.dev](https://trickster.appleschorle.dev).

| Folder      | What                                                                |
| ----------- | ------------------------------------------------------------------- |
| `backend/`  | Go game server; also serves the built frontend from the same binary |
| `frontend/` | Vite + React + TypeScript                                           |

```sh
./run.sh      # local development: game server + Vite dev server with hot reload
./check.sh    # formatting, vet, tests, lint, typecheck and build
./build.sh    # single linux/amd64 binary with the frontend embedded (GOARCH=arm64 ./build.sh for Arm)
```

Needs Go and Node.js (LTS). Details in [`backend/README.md`](backend/README.md)
and [`frontend/README.md`](frontend/README.md).

## License

[GNU Affero General Public License v3.0](LICENSE). If you run a modified
version as a public service, you must offer its source code to its users.

The background music in `frontend/public/music/` is by Kevin MacLeod and is
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), not
the AGPL; see [CREDITS.md](CREDITS.md). The sound effects in
`frontend/public/sfx/` are by Kenney and are CC0.
