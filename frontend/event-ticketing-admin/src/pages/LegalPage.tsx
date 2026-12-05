import { Link } from 'react-router-dom'
import { Shield, FileText, Trash2, ArrowLeft, Mail, ExternalLink } from 'lucide-react'

export type LegalPageType = 'terms-client' | 'terms-admin' | 'privacy' | 'delete-account'

interface LegalSection {
  title: string
  paragraphs: string[]
}

const CONTENT: Record<
  LegalPageType,
  {
    badge: string
    title: string
    subtitle: string
    updatedAt: string
    sections: LegalSection[]
  }
> = {
  'terms-client': {
    badge: 'Venú · App Cliente',
    title: 'Términos y Condiciones de Uso (Clientes)',
    subtitle: 'Aplicable a la aplicación móvil Venú para compradores de boletos.',
    updatedAt: '2 de diciembre de 2026 · Versión 1.0',
    sections: [
      {
        title: '1. Aceptación de los Términos',
        paragraphs: [
          'Al descargar, instalar, registrarse o utilizar la aplicación móvil Venú, usted acepta quedar obligado por estos Términos y Condiciones de Uso y por nuestro Aviso de Privacidad.',
          'Si no está de acuerdo con cualquiera de estas disposiciones, deberá abstenerse de crear una cuenta o utilizar la aplicación.',
        ],
      },
      {
        title: '2. Naturaleza del Servicio e Intermediación',
        paragraphs: [
          'Venú es una plataforma tecnológica de intermediación que conecta a Organizadores independientes con compradores de boletos digitales para eventos presenciales.',
          'El Organizador es el único responsable de la planeación, producción, aforo, horarios, seguridad, reprogramación o cancelación del evento.',
        ],
      },
      {
        title: '3. Registro y Verificación de Identidad',
        paragraphs: [
          'Para comprar boletos deberá crear una cuenta con datos verídicos y verificar su correo electrónico como medida antifraude y anti-reventa. La cuenta es personal e intransferible.',
        ],
      },
      {
        title: '4. Compras, Reserva de 15 Minutos y Pagos',
        paragraphs: [
          'Al avanzar al proceso de pago, los boletos seleccionados quedan reservados durante un máximo de 15 minutos. Todos los precios se muestran en Pesos Mexicanos (MXN).',
          'Los pagos se procesan de forma segura mediante Mercado Pago. Venú no almacena números completos de tarjeta, códigos CVV ni credenciales bancarias.',
        ],
      },
      {
        title: '5. Boletos Digitales y Código QR Dinámico',
        paragraphs: [
          'Los boletos digitales cuentan con un código QR dinámico con firma criptográfica que se renueva cada 20 segundos para evitar falsificaciones. Las capturas de pantalla o impresiones del QR dinámico no son válidas para el acceso.',
          'Cada boleto otorga un único ingreso y cambia a estado Utilizado al ser validado con Venú Scanner.',
        ],
      },
      {
        title: '6. Cancelaciones, Reprogramaciones y Reembolsos',
        paragraphs: [
          'Las compras confirmadas son firmes y no admiten cambios ni cancelaciones voluntarias. Si un evento es cancelado o reprogramado por el Organizador, usted podrá solicitar el reembolso de los boletos no utilizados directamente desde la sección "Mis Boletos" de la aplicación.',
          'Los reembolsos aprobados se acreditan al método de pago original (Mercado Pago) conforme a la Ley Federal de Protección al Consumidor (PROFECO).',
        ],
      },
      {
        title: '7. Conductas Prohibidas y Propiedad Intelectual',
        paragraphs: [
          'Queda prohibida la reventa no autorizada, falsificación o alteración de códigos QR, uso de bots o suplantación de identidad. Todos los derechos de marca, código y diseño de Venú están protegidos por la legislación vigente.',
        ],
      },
      {
        title: '8. Legislación Aplicable y Contacto',
        paragraphs: [
          'Estos Términos se rigen por las leyes federales de los Estados Unidos Mexicanos, sin perjuicio de los derechos del consumidor ante PROFECO. Contacto de soporte: soporte@venu.mx.',
        ],
      },
    ],
  },
  'terms-admin': {
    badge: 'Venú Admin & Venú Scanner',
    title: 'Términos y Condiciones para Organizadores y Administradores',
    subtitle: 'Aplicable al Panel Web Venú Admin y a la app de control de acceso Venú Scanner.',
    updatedAt: '2 de diciembre de 2026 · Versión 1.0',
    sections: [
      {
        title: '1. Objeto y Ámbito',
        paragraphs: [
          'Estos Términos regulan el uso del Panel Web Venú Admin y de la aplicación Venú Scanner por parte de Organizadores, personal autorizado de acceso (staff) y Administradores de la plataforma.',
        ],
      },
      {
        title: '2. Verificación de Identidad (KYC)',
        paragraphs: [
          'Para publicar eventos al público, el Organizador debe completar su verificación KYC proporcionando nombre legal o razón social, RFC válido, cuenta bancaria CLABE (18 dígitos) y documentación empresarial soporte cuando se solicite.',
          'Venú revisará la solicitud en 1 a 3 días hábiles y podrá aprobarla o rechazarla indicando el motivo.',
        ],
      },
      {
        title: '3. Responsabilidades del Organizador',
        paragraphs: [
          'El Organizador es el único responsable de la veracidad de la información del evento, los permisos municipales y de protección civil, derechos de autor, ejecución del espectáculo, seguridad del recinto y cumplimiento fiscal ante el SAT.',
        ],
      },
      {
        title: '4. Pagos, Comisiones y Reembolsos',
        paragraphs: [
          'Los cobros se procesan mediante Mercado Pago. En caso de cancelación o reprogramación, el Organizador debe actualizar de inmediato el estado del evento y atender las solicitudes de reembolso en el módulo correspondiente conforme a PROFECO.',
        ],
      },
      {
        title: '5. Uso de Venú Scanner y Confidencialidad',
        paragraphs: [
          'Venú Scanner es de uso exclusivo para personal autorizado. La cámara del dispositivo se utiliza únicamente para leer códigos QR en tiempo real y nunca almacena fotos ni grabaciones.',
          'El Organizador y su staff se obligan a tratar los datos visibles durante la validación con estricta confidencialidad conforme a la LFPDPPP.',
        ],
      },
      {
        title: '6. Indemnidad y Legislación Aplicable',
        paragraphs: [
          'El Organizador sacará en paz y a salvo a Venú frente a reclamaciones derivadas de la realización, cancelación o incidentes de sus eventos. Estos Términos se rigen por las leyes federales de los Estados Unidos Mexicanos y el Código de Comercio.',
        ],
      },
    ],
  },
  privacy: {
    badge: 'LFPDPPP & Google Play',
    title: 'Aviso de Privacidad Integral — Venú',
    subtitle: 'Aplica a Venú (App Cliente), Venú Scanner y Panel Web Venú Admin.',
    updatedAt: '2 de diciembre de 2026 · Versión 1.0',
    sections: [
      {
        title: '1. Datos Personales que Recabamos',
        paragraphs: [
          '• Compradores (App Venú): nombre, apellido, correo electrónico, contraseña cifrada (hash) e historial de órdenes y boletos. Los pagos se procesan en Mercado Pago; Venú no almacena números de tarjeta ni CVV.',
          '• Organizadores (Venú Admin): nombre, correo, nombre de organización, razón social, RFC, CLABE interbancaria y documentos corporativos para verificación KYC.',
          '• Staff de acceso (Venú Scanner): correo y token de sesión seguro. La cámara se usa únicamente para leer códigos QR en tiempo real sin grabar ni almacenar imágenes.',
        ],
      },
      {
        title: '2. Finalidades del Tratamiento',
        paragraphs: [
          'Utilizamos sus datos exclusivamente para autenticar cuentas, verificar correos electrónicos, emitir boletos con QR dinámico, validar accesos, gestionar reembolsos, verificar organizadores (KYC) y brindar soporte.',
          'Venú NO vende datos personales ni integra redes publicitarias de terceros ni recopila el ID de publicidad del dispositivo.',
        ],
      },
      {
        title: '3. Transferencias y Seguridad',
        paragraphs: [
          'Los datos se alojan de forma segura en Microsoft Azure con cifrado en tránsito (HTTPS/TLS). Los pagos se procesan mediante Mercado Pago. Los tokens de sesión en dispositivos móviles se resguardan en almacenamiento cifrado nativo.',
        ],
      },
      {
        title: '4. Derechos ARCO y Eliminación de Cuenta',
        paragraphs: [
          'Puede ejercer sus derechos de Acceso, Rectificación, Cancelación y Oposición (ARCO) o solicitar la eliminación permanente de su cuenta en nuestra página de Eliminación de Cuenta (/eliminar-cuenta) o escribiendo a soporte@venu.mx.',
        ],
      },
      {
        title: '5. Privacidad de Menores',
        paragraphs: [
          'Nuestros servicios no están dirigidos a menores de 13 años y no recabamos intencionalmente datos personales de menores sin autorización verificable de padres o tutores.',
        ],
      },
    ],
  },
  'delete-account': {
    badge: 'Control de Datos',
    title: 'Eliminación de Cuenta y Datos Personales',
    subtitle: 'Procedimiento oficial para eliminar tu cuenta en Venú, Venú Admin y Venú Scanner.',
    updatedAt: '2 de diciembre de 2026 · Versión 1.0',
    sections: [
      {
        title: '1. Cómo solicitar la eliminación de tu cuenta',
        paragraphs: [
          'Envía un correo electrónico desde la dirección registrada en tu cuenta a soporte@venu.mx con el asunto "Eliminación de cuenta Venú", o inicia la solicitud desde la app Venú en Mi Perfil → Legal y Privacidad → Solicitar eliminación de cuenta.',
        ],
      },
      {
        title: '2. Qué datos se eliminan',
        paragraphs: [
          'Una vez verificada tu identidad (plazo máximo de 15 días hábiles), eliminaremos permanentemente tu nombre, apellido, correo electrónico, contraseña cifrada, tokens de sesión y perfil.',
        ],
      },
      {
        title: '3. Qué datos pueden conservarse por obligación legal',
        paragraphs: [
          'Los registros financieros anonimizados o bloqueados correspondientes a órdenes pagadas o reembolsos procesados pueden conservarse hasta por 5 años exclusivamente para cumplimiento fiscal, contable y prevención de contracargos conforme a la ley mexicana.',
        ],
      },
      {
        title: '4. Consideraciones importantes',
        paragraphs: [
          'La eliminación es irreversible y provocará la pérdida de acceso a los boletos digitales asociados a la cuenta. Si tienes eventos próximos o reembolsos en trámite, te recomendamos esperar a que concluyan.',
        ],
      },
    ],
  },
}

export default function LegalPage({ type }: { type: LegalPageType }) {
  const doc = CONTENT[type]
  const Icon =
    type === 'privacy' ? Shield : type === 'delete-account' ? Trash2 : FileText

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#F0F6FC] py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B949E] hover:text-[#F0F6FC] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a Venú
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to="/terminos"
              className={`px-3 py-1.5 rounded-lg border transition ${
                type === 'terms-client'
                  ? 'border-[#FA4616] bg-[#FA4616]/15 text-[#FA4616] font-semibold'
                  : 'border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
              }`}
            >
              T&C Clientes
            </Link>
            <Link
              to="/terminos-organizadores"
              className={`px-3 py-1.5 rounded-lg border transition ${
                type === 'terms-admin'
                  ? 'border-[#FA4616] bg-[#FA4616]/15 text-[#FA4616] font-semibold'
                  : 'border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
              }`}
            >
              T&C Organizadores
            </Link>
            <Link
              to="/privacidad"
              className={`px-3 py-1.5 rounded-lg border transition ${
                type === 'privacy'
                  ? 'border-[#FA4616] bg-[#FA4616]/15 text-[#FA4616] font-semibold'
                  : 'border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
              }`}
            >
              Privacidad
            </Link>
            <Link
              to="/eliminar-cuenta"
              className={`px-3 py-1.5 rounded-lg border transition ${
                type === 'delete-account'
                  ? 'border-[#FA4616] bg-[#FA4616]/15 text-[#FA4616] font-semibold'
                  : 'border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
              }`}
            >
              Eliminar Cuenta
            </Link>
          </nav>
        </div>

        {/* Header */}
        <header className="rounded-2xl border border-[#30363D] bg-[#161B22] p-6 sm:p-8 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FA4616]/15 border border-[#FA4616]/30 text-[#FA4616] text-xs font-semibold">
            <Icon className="w-3.5 h-3.5" />
            {doc.badge}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F0F6FC]">
            {doc.title}
          </h1>
          <p className="text-sm text-[#8B949E]">{doc.subtitle}</p>
          <p className="text-xs text-[#6E7681]">Última actualización: {doc.updatedAt}</p>
        </header>

        {/* Sections */}
        <main className="space-y-4">
          {doc.sections.map((section) => (
            <section
              key={section.title}
              className="rounded-2xl border border-[#30363D] bg-[#161B22] p-5 sm:p-6 space-y-2.5"
            >
              <h2 className="text-base font-semibold text-[#F0F6FC]">{section.title}</h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-[#C9D1D9]">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </main>

        {/* Action box for account deletion */}
        {type === 'delete-account' && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#F0F6FC]">
                ¿Deseas iniciar tu solicitud de eliminación?
              </h3>
              <p className="text-xs text-[#8B949E]">
                Envía un correo desde la cuenta registrada a soporte@venu.mx.
              </p>
            </div>
            <a
              href="mailto:soporte@venu.mx?subject=Eliminaci%C3%B3n%20de%20cuenta%20Ven%C3%BA&body=Hola%20equipo%20de%20Ven%C3%BA%2C%0A%0ASolicito%20la%20eliminaci%C3%B3n%20permanente%20de%20mi%20cuenta%20asociada%20a%20este%20correo%20electr%C3%B3nico."
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition shrink-0"
            >
              <Mail className="w-4 h-4" />
              Enviar solicitud por correo
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        <footer className="text-center text-xs text-[#6E7681] pt-4">
          © {new Date().getFullYear()} Venú · Todos los derechos reservados · soporte@venu.mx
        </footer>
      </div>
    </div>
  )
}
