FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates zstd gcc libc6-dev libseccomp-dev
RUN curl --retry 3 -fsSL https://github.com/leanprover/lean4/releases/download/v4.36.0/lean-4.36.0-linux.tar.zst -o /tmp/lean.zst \
 && echo '2b7ab1ed8b92d2e6abfaf41344823b510064dbc9c0260cac73eb496ab2dea6eb  /tmp/lean.zst' | sha256sum -c - \
 && mkdir /lean && tar --zstd -xf /tmp/lean.zst -C /lean --strip-components=1 --exclude='*.a' --exclude='*/src/*'
COPY guard.c /guard.c
RUN gcc -O2 /guard.c -lseccomp -o /guard
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libseccomp2 libgmp10 libatomic1
COPY --from=build /lean /lean
COPY --from=build /guard /guard
WORKDIR /srv
COPY check.mjs .
USER node
CMD ["node","check.mjs"]
