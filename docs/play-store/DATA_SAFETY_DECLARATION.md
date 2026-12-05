# Declaración de Seguridad de Datos (Data Safety) — Google Play Console

Usa esta guía para responder con exactitud el cuestionario **Contenido de la app → Seguridad de los datos** en Google Play Console y evitar rechazos por inconsistencias entre el código y el formulario.

---

## 1. Venú (App Cliente — `com.venu.app`)

### Preguntas generales
- **¿Tu app recopila o comparte alguno de los tipos de datos de usuario obligatorios?** → **Sí**
- **¿Todos los datos de usuario recopilados por tu app están encriptados en tránsito?** → **Sí** (todo viaja por HTTPS/TLS hacia Azure y Mercado Pago; `usesCleartextTraffic="false"`).
- **¿Ofreces a los usuarios una forma de solicitar que se borren sus datos / cuenta?** → **Sí**
  - **URL de eliminación de cuenta:** `https://venu-taupe.vercel.app/eliminar-cuenta`
  - **¿Se puede solicitar también dentro de la app?** → **Sí** (`Mi Perfil → Legal y Privacidad → Solicitar eliminación de cuenta`).
- **¿Tu app usa el ID de publicidad (AD_ID)?** → **No**

### Tipos de datos recopilados (NO compartidos con terceros publicitarios)
| Categoría | Tipo de dato | ¿Recopilado? | ¿Compartido? | ¿Opcional? | Finalidad |
|---|---|---|---|---|---|
| **Información personal** | Nombre | Sí | No | Obligatorio | Funcionalidad de la app, Administración de la cuenta |
| **Información personal** | Dirección de correo electrónico | Sí | No | Obligatorio | Funcionalidad de la app, Prevención de fraudes/seguridad, Administración de la cuenta |
| **Información financiera** | Historial de compras | Sí | No | Obligatorio | Funcionalidad de la app (emisión de boletos y reembolsos) |
| **Información financiera** | Información de pago (tarjetas) | **No** *(lo procesa Mercado Pago externamente en WebView)* | No | — | — |
| **Ubicación / Contactos / Cámara / Micrófono / Fotos** | Todos | **No** | No | — | — |

---

## 2. Venú Scanner (`com.venu.ticketscanner`)

### Preguntas generales
- **¿Tu app recopila o comparte alguno de los tipos de datos de usuario obligatorios?** → **Sí**
- **¿Todos los datos de usuario recopilados por tu app están encriptados en tránsito?** → **Sí** (HTTPS/TLS).
- **¿La app admite la creación de cuentas?** → **No** (las cuentas de staff son creadas/asignadas por el administrador desde el panel web).
  - *Nota:* Aun así, en la política de privacidad se incluye `https://venu-taupe.vercel.app/eliminar-cuenta` para solicitudes de baja.
- **¿Tu app usa el ID de publicidad (AD_ID)?** → **No**

### Tipos de datos recopilados
| Categoría | Tipo de dato | ¿Recopilado? | ¿Compartido? | ¿Opcional? | Finalidad |
|---|---|---|---|---|---|
| **Información personal** | Dirección de correo electrónico | Sí | No | Obligatorio (para login real) | Funcionalidad de la app, Administración de la cuenta |
| **Fotos y videos** | Fotos / Videos | **No** *(la cámara solo lee códigos QR en memoria en tiempo real y no guarda ni sube imágenes)* | No | — | — |
| **Ubicación / Contactos / Audio / Financiera** | Todos | **No** | No | — | — |
