# Guía de Publicación en Google Play Store — Venú y Venú Scanner

Esta guía reúne todos los pasos y requisitos normativos de **Google Play Console** para publicar ambas aplicaciones con la mayor probabilidad de aprobación en la primera revisión.

---

## 1. Resumen de Aplicaciones

| Propiedad | Venú (Cliente) | Venú Scanner (Staff) |
|---|---|---|
| **Tecnología** | Flutter | React Native (Expo) |
| **Application ID / Package** | `com.venu.app` | `com.venu.ticketscanner` |
| **Versión inicial** | `1.0.0` (`versionCode: 1`) | `1.0.0` (`versionCode: 1`) |
| **Target SDK** | Android 15 (API 35) | Android 15 (API 35) |
| **Formato para Play Store** | `.aab` (Android App Bundle) | `.aab` (Android App Bundle) |
| **Formato instalable directo** | `.apk` (Release firmado) | `.apk` (Release firmado) |
| **Ícono 512×512** | `docs/play-store/assets/venu-client-icon-512.png` | `docs/play-store/assets/venu-scanner-icon-512.png` |
| **Gráfico de funciones 1024×500** | `docs/play-store/assets/venu-client-feature-1024x500.png` | `docs/play-store/assets/venu-scanner-feature-1024x500.png` |

---

## 2. Requisitos Previos Antes de Subir (Checklist Obligatorio)

### A. Actualizar datos legales reales y desplegar la Web
1. Reemplaza los campos entre corchetes (`[RAZÓN SOCIAL...]`, `[DOMICILIO...]`, `[CIUDAD...]`, `[soporte@venu.mx]`) en:
   - `docs/legal/TERMINOS_Y_CONDICIONES_CLIENTE.md`
   - `docs/legal/TERMINOS_Y_CONDICIONES_ADMIN_ORGANIZADORES.md`
   - `docs/legal/AVISO_DE_PRIVACIDAD.md`
   - `docs/legal/ELIMINACION_DE_CUENTA.md`
   - `frontend/event-ticketing-admin/src/pages/LegalPage.tsx`
   - `flutter_cliente/lib/features/legal/presentation/legal_document_screen.dart`
2. Despliega `frontend/event-ticketing-admin` en **Vercel** (`https://venu-taupe.vercel.app`) y verifica que estas 4 URLs respondan con `200 OK` sin pedir login:
   - `https://venu-taupe.vercel.app/privacidad` (**Obligatoria** en Play Console)
   - `https://venu-taupe.vercel.app/eliminar-cuenta` (**Obligatoria** en Play Console para apps con cuentas)
   - `https://venu-taupe.vercel.app/terminos`
   - `https://venu-taupe.vercel.app/terminos-organizadores`

### B. Respaldar el Keystore de firma
- El keystore de subida de `flutter_cliente` está en `flutter_cliente/android/app/upload-keystore.jks` y sus credenciales en `flutter_cliente/android/key.properties` (ambos ignorados por `.gitignore`).
- **Guarda una copia cifrada en la nube o gestor de contraseñas.** Nunca subas estos archivos a GitHub.
- Al crear la app en Google Play Console, mantén habilitado **Play App Signing** (obligatorio para apps nuevas): Google gestionará la clave de firma de distribución final usando tu keystore como *upload key*.

### C. Política de Pagos (Mercado Pago vs. Google Play Billing)
- Google Play permite usar procesadores externos como **Mercado Pago** sin Google Play Billing cuando la compra corresponde a **bienes físicos o servicios/eventos que se consumen fuera de la app** (conciertos, conferencias, eventos presenciales).
- En Play Console → **Declaración de pagos**, indica que los cobros corresponden exclusivamente a boletos para eventos presenciales (servicios físicos fuera de la aplicación).

### D. Acceso a la App para Revisores de Google (¡CRÍTICO!)
Google rechaza automáticamente apps con login si el revisor no puede entrar a probarlas:
1. **Para Venú (Cliente):**
   - En Play Console → **Contenido de la app → Acceso a la aplicación**, selecciona *"Algunas o todas las funciones están restringidas"*.
   - Proporciona una cuenta de prueba activa (ej. `revisor@venu.mx` / contraseña segura) que **ya tenga el correo verificado** y al menos 1 boleto de ejemplo en **"Mis Boletos"** para que el revisor pueda ver el QR dinámico sin necesidad de pagar con tarjeta real.
2. **Para Venú Scanner:**
   - Selecciona *"Todas las funciones están restringidas"*.
   - Proporciona credenciales de una cuenta de Staff/Organizador de prueba **Y** menciona en las instrucciones que también dispone del botón **"Entrar en Modo Demo (probar cámara)"** en la pantalla de inicio de sesión para verificar el escaneo QR inmediato.

### E. Capturas de Pantalla (Screenshots)
Prepara al menos **2 a 4 capturas de pantalla** en resolución vertical (ej. `1080×1920` o `1080×2400`) desde un dispositivo o emulador real:
- **Venú Cliente:** 1) Catálogo de eventos, 2) Detalle de evento y selección de boletos, 3) Mis Boletos con QR dinámico, 4) Mi Perfil.
- **Venú Scanner:** 1) Pantalla de inicio de sesión, 2) Escáner QR activo, 3) Resultado de boleto válido (verde), 4) Historial de escaneos.

### F. Prueba Cerrada (Solo si tu cuenta de Play Console es Personal nueva)
- Si tu cuenta de desarrollador de Google Play es **Personal** (creada después de noviembre de 2023), Google exige ejecutar una **Prueba Cerrada** con al menos **12 testers activos durante 14 días consecutivos** antes de habilitar el botón de "Publicar en Producción".
- Si tu cuenta es de **Organización (con número D-U-N-S)**, puedes publicar directamente en Producción sin esperar los 14 días.

---

## 3. Comandos de Compilación (APK Instalable y AAB para Play Store)

### Venú (App Cliente — Flutter)
```bash
cd flutter_cliente
flutter pub get
# APK instalable (pruebas / distribución directa):
flutter build apk --release
# AAB obligatorio para subir a Google Play Console:
flutter build appbundle --release
```
Archivos resultantes:
- APK: `flutter_cliente/build/app/outputs/flutter-apk/app-release.apk`
- AAB: `flutter_cliente/build/app/outputs/bundle/release/app-release.aab`

### Venú Scanner (App Staff — Expo / React Native)
**Opción 1 — EAS Build (recomendado para producción en Play Store):**
```bash
cd ticket-scanner-app
npx eas login
# APK instalable:
npx eas build -p android --profile preview
# AAB para Google Play Store:
npx eas build -p android --profile production
```
**Opción 2 — Compilación local con Gradle (prebuild):**
```bash
cd ticket-scanner-app
npx expo prebuild --platform android
cd android
./gradlew assembleRelease   # Genera APK en app/build/outputs/apk/release/
./gradlew bundleRelease     # Genera AAB en app/build/outputs/bundle/release/
```
