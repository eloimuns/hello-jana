# ---------- BUILD STAGE ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build

WORKDIR /src
COPY JanaWishlist.csproj ./
COPY Models ./Models
COPY Services ./Services
COPY Program.cs ./
COPY wwwroot ./wwwroot

RUN dotnet publish JanaWishlist.csproj -c Release -o /app/publish /p:UseAppHost=false

# ---------- RUNTIME STAGE ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS runtime

RUN apk add --no-cache tzdata su-exec

WORKDIR /app
COPY --from=build /app/publish ./

RUN mkdir -p /app/data/uploads /app/data/backups \
    && chown -R app:app /app/data

ENV ASPNETCORE_URLS=http://+:8080 \
    PORT=8080 \
    DATA_DIR=/app/data \
    DOTNET_gcServer=0 \
    DOTNET_GCHeapHardLimit=0x8000000 \
    DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 \
    DOTNET_EnableDiagnostics=0

EXPOSE 8080
VOLUME ["/app/data"]

ENTRYPOINT ["/bin/sh", "-c", "mkdir -p \"${DATA_DIR:-/app/data}/uploads\" \"${DATA_DIR:-/app/data}/backups\" && if [ \"$(id -u)\" = \"0\" ]; then chown -R app:app \"${DATA_DIR:-/app/data}\" && exec su-exec app dotnet /app/JanaWishlist.dll; else exec dotnet /app/JanaWishlist.dll; fi"]
