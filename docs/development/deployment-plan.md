# Deployment plan

Decided by the owner on 2026-12-23. **Only `staging.lozema.com` exists today**, see [staging.md](staging.md). Everything else on this page is a plan. Since 2026-12-25 Lozema is one project without a paid edition, so the addresses for licenses and the owner's console are not needed for it and are not being built: a change of DNS, a deployment to production and a public release each need the owner's own words.

## Addresses

One domain, and no other host without the owner's approval.

| Address | What | Who gets in | State |
| --- | --- | --- | --- |
| `lozema.com` | Website | Everybody | Planned |
| `lozema.com/docs` | Documentation and component library | Everybody | Planned |
| `lozema.com/modules` | Overview of the modules | Everybody | Planned |
| `lozema.com/api/v1/...` | Licenses, updates and delivery of modules for the servers of customers | A server with its own credentials | Not being built, was planned. The place is a proposal of this plan |
| `console.lozema.com`, with `/licenses`, `/updates`, `/modules` and `/statistics` | The owner's console | The owner only | Not being built, was planned |
| `staging.lozema.com` | The state of `develop` | Whoever has the password of the server | Running |

Why the addresses for customers do not stand on `console.lozema.com`: the console can then be closed for everybody but the owner before a request reaches a program, and a session of one host is never valid on the other. If the owner prefers another place, only the address changes.

## Addresses for programs

- Each has a version in its path. A new version stands beside the old one, and the old one is announced as ending before it ends. Servers of customers are updated late.
- Those for customers and those of the owner are two programs with two ways of signing in and two sets of rights. The one for customers has no route that manages anything.
- A customer's server is known by credentials of its own, which can be revoked alone.
- What is delivered is signed. The server of the customer checks the signature against a key that it already holds, so a stolen server or address cannot deliver a false module.
- When a service does not answer, installations go on working.

## Several services on one server

Allowed at first. Each service then has, for itself:

| | Rule |
| --- | --- |
| System user | One for each service, without the rights of another one |
| Program | A unit of its own with limits for memory, processor and processes, so that one cannot starve the others |
| Port | Reachable on the machine only; the proxy is the only way in |
| Database | One database for each service, with one user that reads and writes and another that changes tables. No service reads the database of another |
| Secrets | A file that only its system user can read. Signing keys are not on the server of a service that customers reach |
| Deployment | A pipeline and a key of its own. The key can deploy this service and nothing else |
| Backup | Made, kept and tried on its own |

`deploy/staging/` already works like this for the first service, and is the pattern for the next.

**Staging and production never share a database, a user or a key.** Before another service joins a server, somebody measures what is free there: memory, processor, and above all disk. The present server is shared with other sites of the owner, and its disk was already well filled when staging was set up. It is enough for staging; for production, a server of its own is the recommendation. That costs money, so it is the owner's decision.

## Moving a service to its own server

Prepared from the start, so that a move changes settings and no code:

- Services speak to each other only through their addresses, never through a common folder or database.
- Every address, connection and key is a setting.
- A service keeps nothing on the disk that is not in its database or in a store for files that can be moved.
- The move: set up the new server with the same script, copy the database, start the service there, change the proxy, keep the old one until the new one has proven itself.

## What needs the owner

| Step | Why |
| --- | --- |
| DNS for `lozema.com` and `console.lozema.com` | Not changed without the owner's words |
| A server for production, and its cost | Not ordered without the owner's words |
| Making and keeping the signing keys | Only the owner holds them; they never appear in a repository or a chat |
