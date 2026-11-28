# 👶 Llista de naixement de la Jana — Lista de Nacimiento

Aplicación web autohospedada, ultraligera (~35–45 MB de RAM) y bilingüe (**Català / Español**) para gestionar la lista de nacimiento de **Jana**. Construida con **ASP.NET Core 10 Minimal API** sin dependencias externas ni base de datos pesada: todo se guarda de forma atómica en ficheros locales dentro de `./data`.

---

## 🚀 Inicio rápido con Docker Compose

1. Copia el archivo de variables de entorno y configura tu contraseña de administración:

```bash
cp .env.example .env
nano .env
```

2. Levanta el contenedor:

```bash
docker compose up -d --build
```

3. Comprueba que está sano:

```bash
curl http://localhost:8080/api/health
# {"status":"ok","app":"Jana"}
```

- **Vista pública (familia y amigos):** `http://<IP>:8080/`
- **Panel de administración (papás):** `http://<IP>:8080/admin`

> **Seguridad:** Si no defines `ADMIN_PASSWORD`, la contraseña por defecto es `jana2026` (verás un aviso en los logs). Cámbiala siempre antes de abrir la web a Internet.

---

## 🌐 Despliegue en Proxmox + NPMplus

La aplicación está pensada para correr en un LXC/VM de Proxmox con Docker detrás de **NPMplus** (o Nginx Proxy Manager):

1. En **NPMplus**, crea un nuevo *Proxy Host*:
   - **Domain Names:** `jana.tudominio.com`
   - **Scheme:** `http`
   - **Forward Hostname / IP:** IP del LXC/VM donde corre Docker (o `jana-wishlist` si comparten red Docker)
   - **Forward Port:** `8080` (o el valor de `PORT` en tu `.env`)
   - Activa **SSL** con Let's Encrypt y **Force SSL**.
2. Asegúrate de mantener `TRUST_PROXY_HEADERS=true` en `.env` (valor por defecto) para que la app respete `X-Forwarded-For` y `X-Forwarded-Proto` (cookies `Secure` y rate-limit por IP real).
3. Añade `PUBLIC_URL=https://jana.tudominio.com` en `.env` para que los avisos de Telegram incluyan un enlace directo al panel.

El contenedor ejecuta .NET como usuario sin privilegios (`app`, UID 1654) y ajusta automáticamente los permisos del volumen `./data:/app/data` al arrancar, evitando problemas típicos de permisos en bind-mounts de Proxmox.

---

## 📲 Notificaciones de Telegram (opcional)

Recibe un aviso instantáneo cada vez que alguien marque un regalo como comprado:

1. Habla con [@BotFather](https://t.me/BotFather) en Telegram y crea un bot con `/newbot` para obtener el `TELEGRAM_BOT_TOKEN`.
2. Inicia conversación con tu bot (cada persona que quiera recibir avisos debe pulsar `/start` en el bot; o añádelo a un grupo familiar) y obtén el `TELEGRAM_CHAT_ID` (puedes usar [@userinfobot](https://t.me/userinfobot) o consultar `https://api.telegram.org/bot<TOKEN>/getUpdates`).
3. Rellena `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` en `.env` (puedes indicar **varios IDs separados por comas**, por ejemplo `TELEGRAM_CHAT_ID=123456789,987654321`) y reinicia:

```bash
docker compose up -d
```

4. Entra en `/admin` y pulsa **Probar Telegram** para verificar que llega el mensaje.

---

## 💾 Datos y copias de seguridad

Todo el estado persistente vive en la carpeta `./data`:

```text
data/
├── store.json          # Configuración, regalos y compras (escritura atómica)
├── .session_secret     # Clave HMAC autogenerada para cookies de sesión
├── uploads/            # Fotos subidas desde el panel admin
└── backups/            # Copias automáticas rotativas (últimas 25 versiones de store.json)
```

- Cada modificación crea automáticamente una copia previa en `./data/backups/` antes de reemplazar `store.json` de forma atómica.
- Para hacer un backup completo (incluyendo fotos), basta con copiar la carpeta `./data`.

---

## ⚙️ Variables de entorno

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `PORT` | `8080` | Puerto expuesto en el host por `docker-compose.yml` |
| `DATA_DIR` | `./data` (`/app/data` en Docker) | Carpeta de datos persistentes |
| `ADMIN_PASSWORD` | `jana2026` | Contraseña del panel `/admin` |
| `SESSION_SECRET` | *(autogenerado)* | Clave de firma de cookies (si se omite, se guarda en `data/.session_secret`) |
| `TRUST_PROXY_HEADERS` | `true` | Confía en `X-Forwarded-For` y `X-Forwarded-Proto` (NPMplus) |
| `TELEGRAM_BOT_TOKEN` | *(vacío)* | Token del bot de Telegram |
| `TELEGRAM_CHAT_ID` | *(vacío)* | Uno o varios Chat IDs separados por comas (o ID de grupo) |
| `PUBLIC_URL` | *(vacío)* | URL pública usada en los enlaces de Telegram |

---

*Fet amb molt d'amor per a la Jana* 💛
