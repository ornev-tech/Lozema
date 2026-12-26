# The admin application with the add-on modules, without a database. compose.yaml beside it brings one.
# From the root of the repository: docker build -f deploy/docker/Dockerfile .
FROM node:22-bookworm-slim AS node

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
COPY --from=node /usr/local/bin/node /usr/local/bin/
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN apt-get update -q && apt-get install -y -q --no-install-recommends unzip
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm && npm install --global pnpm@10.28.0
WORKDIR /source
COPY . .
# The commit stands at the foot of every page.
ARG COMMIT=
RUN pnpm install --frozen-lockfile \
 && pnpm build --web \
 && dotnet publish examples/Lozema.Admin -c Release -o /out -p:SourceRevisionId="$COMMIT" \
 && mkdir -p /out/App_Data /keys

FROM mcr.microsoft.com/dotnet/aspnet:10.0
LABEL org.opencontainers.image.title="Lozema" org.opencontainers.image.source="https://github.com/Lozema/Lozema" org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY --from=build /out .
COPY LICENSE THIRD-PARTY-NOTICES.md ./
COPY --from=build --chown=$APP_UID /out/App_Data App_Data
COPY --from=build --chown=$APP_UID /keys /keys
ENV ASPNETCORE_HTTP_PORTS=8080 Lozema_DataProtection__FolderPath=/keys
VOLUME ["/app/App_Data", "/keys"]
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["./Lozema.Admin"]
