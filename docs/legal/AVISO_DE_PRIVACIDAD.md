# Aviso de Privacidad Integral — Venú

**Última actualización:** 2 de diciembre de 2026  
**Versión:** 1.0  
**Aplica a:** Aplicación móvil **Venú** (`com.venu.app`), aplicación móvil **Venú Scanner** (`com.venu.ticketscanner`) y Panel Web **Venú Admin** (`https://venu-taupe.vercel.app`)

En cumplimiento con la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)** de México y las políticas de privacidad de **Google Play Store**, **[RAZÓN SOCIAL O NOMBRE DEL RESPONSABLE DE VENÚ]** (en adelante, **"Venú"**), con domicilio en **[DOMICILIO FISCAL / CIUDAD, ESTADO, MÉXICO]**, pone a su disposición el presente Aviso de Privacidad Integral.

---

## 1. Datos Personales que Recabamos

Dependiendo de su rol dentro del ecosistema Venú, recabamos únicamente los datos necesarios para prestar el servicio:

### A. Usuarios Compradores (App Venú — Cliente)
- **Datos de identificación y contacto:** Nombre, apellido y correo electrónico.
- **Credenciales de acceso:** Contraseña almacenada únicamente en formato cifrado (*hash* seguro) y tokens de sesión guardados en el almacenamiento seguro cifrado del dispositivo (`Flutter Secure Storage`).
- **Datos de transacciones y boletos:** Historial de órdenes, eventos adquiridos, códigos de boletos, estado de validación y solicitudes de reembolso.
- **Datos de pago:** Los pagos son procesados directamente por **Mercado Pago**. Venú recibe únicamente identificadores de transacción y estado del pago; **Venú NO recaba ni almacena números de tarjeta, CVV ni NIP**.

### B. Organizadores y Administradores (Panel Web Venú Admin)
- **Datos de identificación y contacto:** Nombre, apellido, nombre de la organización o marca y correo electrónico.
- **Datos fiscales y bancarios (Verificación KYC):** Razón social o nombre legal, RFC, CLABE interbancaria (18 dígitos) y documentos empresariales adjuntos (ej. acta constitutiva o constancia fiscal).

### C. Personal de Acceso (App Venú Scanner)
- **Credenciales de autenticación:** Correo electrónico y token de sesión almacenado en el almacén seguro del dispositivo (`Expo Secure Store`).
- **Permiso de cámara:** Se solicita acceso a la cámara del dispositivo **exclusivamente para leer códigos QR en tiempo real** y validar el acceso al evento. **Venú Scanner no toma fotografías, no graba video y no transmite imágenes de la cámara a ningún servidor.**
- **Historial local de escaneos:** Registro temporal en el dispositivo con el resultado de los boletos validados durante la jornada operativa.

---

## 2. Finalidades del Tratamiento

### Finalidades Primarias (necesarias para el servicio)
1. Crear, autenticar y administrar su cuenta de usuario, organizador o personal de acceso.
2. Verificar su correo electrónico como medida antifraude y anti-reventa.
3. Procesar órdenes de compra, emitir boletos digitales con QR dinámico y validar el acceso en el recinto.
4. Gestionar solicitudes de reembolso en caso de cancelación o reprogramación de eventos.
5. Realizar la verificación de identidad (KYC) de organizadores y dispersar liquidaciones de venta.
6. Brindar soporte técnico, atender aclaraciones y cumplir con obligaciones legales y fiscales.

### Finalidades Secundarias
Venú **no** vende sus datos personales ni utiliza redes de publicidad de terceros (*AdMob*, rastreadores publicitarios) ni recopila el ID de publicidad del dispositivo (AD_ID).

---

## 3. Permisos de las Aplicaciones Móviles

| Aplicación | Permiso Android | Finalidad estricta |
|---|---|---|
| **Venú (Cliente)** | `INTERNET` / `ACCESS_NETWORK_STATE` | Consultar catálogo de eventos, iniciar sesión, procesar compras con Mercado Pago y obtener boletos. |
| **Venú Scanner** | `CAMERA` | Escanear códigos QR de boletos en el punto de acceso del evento en tiempo real. |
| **Venú Scanner** | `VIBRATE` | Emitir retroalimentación háptica al confirmar si un boleto es válido o inválido. |
| **Venú Scanner** | `INTERNET` | Validar el código QR del boleto contra el servidor de Venú en tiempo real. |

---

## 4. Transferencias y Terceros Proveedores

Para operar la plataforma de manera segura, sus datos pueden ser tratados por los siguientes proveedores tecnológicos bajo estrictos acuerdos de confidencialidad y seguridad:
- **Microsoft Azure:** Alojamiento de infraestructura backend y base de datos en la nube (cifrado en tránsito mediante HTTPS/TLS).
- **Mercado Pago:** Procesamiento seguro de pagos y gestión de reembolsos.
- **Proveedor de correo transaccional:** Envío de códigos de verificación de correo electrónico y notificaciones operativas.
- **Organizadores del evento adquirido:** Únicamente los datos necesarios para gestionar el acceso al evento y atender reembolsos (nombre y estatus del boleto).

No transferimos sus datos personales a terceros para fines comerciales o publicitarios ajenos al servicio.

---

## 5. Seguridad y Conservación de Datos

- Todas las comunicaciones entre las aplicaciones móviles, el panel web y la API de Venú se realizan mediante **HTTPS/TLS cifrado**.
- Los tokens de autenticación se guardan utilizando el almacenamiento seguro cifrado nativo del sistema operativo (Android Keystore / iOS Keychain).
- Conservamos sus datos personales mientras su cuenta permanezca activa o durante el tiempo estrictamente necesario para cumplir obligaciones fiscales, mercantiles y de prevención de fraude (hasta 5 años para registros de transacciones financieras conforme al Código Fiscal de la Federación).

---

## 6. Derechos ARCO y Eliminación de Cuenta

Usted tiene derecho a **Acceder, Rectificar, Cancelar u Oponerse** (Derechos ARCO) al tratamiento de sus datos personales, así como a solicitar la **eliminación de su cuenta y datos asociados**.

### Cómo eliminar su cuenta:
1. **Desde la app Venú (Cliente):** Vaya a **Mi Perfil → Solicitar eliminación de cuenta**.
2. **Desde la web (sin necesidad de tener la app instalada):** Ingrese a `https://venu-taupe.vercel.app/eliminar-cuenta`.
3. **Por correo electrónico:** Envíe una solicitud desde su correo registrado a `[privacidad@venu.mx]` o `[soporte@venu.mx]` con el asunto *"Solicitud de Eliminación de Cuenta / Derechos ARCO"*.

Atenderemos su solicitud en un plazo máximo de **20 días hábiles** conforme a la LFPDPPP. Para más detalle sobre qué datos se eliminan y cuáles pueden conservarse por mandato legal, consulte nuestra política en `https://venu-taupe.vercel.app/eliminar-cuenta`.

---

## 7. Privacidad de Menores

Nuestros servicios no están dirigidos a menores de 13 años y no recabamos intencionalmente datos personales de menores sin el consentimiento verificable de sus padres o tutores. Si detectamos una cuenta creada por un menor sin autorización, procederemos a su eliminación inmediata.

---

## 8. Cambios al Aviso de Privacidad

Nos reservamos el derecho de actualizar este Aviso de Privacidad. Cualquier modificación será publicada en `https://venu-taupe.vercel.app/privacidad` y dentro de las aplicaciones móviles con la fecha de última actualización correspondiente.

---

## 9. Contacto de Privacidad

- **Responsable de Privacidad:** Equipo de Privacidad de Venú
- **Correo electrónico:** `[privacidad@venu.mx]` / `[soporte@venu.mx]`
- **Sitio web:** `https://venu-taupe.vercel.app/privacidad`
