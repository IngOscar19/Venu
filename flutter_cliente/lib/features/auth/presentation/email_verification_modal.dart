import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/theme/broncos_theme.dart';
import '../../../shared/widgets/custom_button.dart';
import '../data/auth_repository.dart';

class EmailVerificationModal extends StatefulWidget {
  final AuthRepository authRepository;

  const EmailVerificationModal({
    super.key,
    required this.authRepository,
  });

  static Future<bool> show(
    BuildContext context, {
    AuthRepository? authRepository,
  }) async {
    final result = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => EmailVerificationModal(
        authRepository: authRepository ?? AuthRepository(),
      ),
    );
    return result ?? false;
  }

  @override
  State<EmailVerificationModal> createState() => _EmailVerificationModalState();
}

class _EmailVerificationModalState extends State<EmailVerificationModal> {
  static const int _duracionPorDefectoSegundos = 180; // 3 minutos

  final TextEditingController _codeController = TextEditingController();

  bool _isLoading = false;
  bool _isVerified = false;
  String? _errorMessage;
  String? _userEmail;
  String? _simulatedCode;

  Timer? _expirationTimer;
  int _remainingSeconds = _duracionPorDefectoSegundos;
  bool _codeExpired = false;

  Timer? _cooldownTimer;
  int _cooldownSeconds = 0;

  @override
  void initState() {
    super.initState();
    _cargarUsuarioYEnviar();
  }

  @override
  void dispose() {
    _expirationTimer?.cancel();
    _cooldownTimer?.cancel();
    _codeController.dispose();
    super.dispose();
  }

  Future<void> _cargarUsuarioYEnviar() async {
    final user = await widget.authRepository.getCurrentUser();
    if (!mounted) return;
    setState(() {
      _userEmail = user?['email']?.toString() ?? 'tu correo registrado';
    });
    await _enviarCodigo();
  }

  void _iniciarTemporizadorExpiracion(int segundos) {
    _expirationTimer?.cancel();
    setState(() {
      _remainingSeconds = segundos;
      _codeExpired = false;
    });

    _expirationTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_remainingSeconds > 1) {
        setState(() {
          _remainingSeconds--;
        });
      } else {
        timer.cancel();
        setState(() {
          _remainingSeconds = 0;
          _codeExpired = true;
        });
      }
    });
  }

  void _iniciarCooldown(int segundos) {
    _cooldownTimer?.cancel();
    setState(() {
      _cooldownSeconds = segundos;
    });

    _cooldownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_cooldownSeconds > 1) {
        setState(() {
          _cooldownSeconds--;
        });
      } else {
        timer.cancel();
        setState(() {
          _cooldownSeconds = 0;
        });
      }
    });
  }

  String _formatearTiempo(int totalSeconds) {
    final minutes = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final seconds = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  Future<void> _enviarCodigo() async {
    if (_cooldownSeconds > 0) return;

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final res = await widget.authRepository.sendEmailVerification();
      if (!mounted) return;

      if (res['emailVerified'] == true) {
        _expirationTimer?.cancel();
        setState(() {
          _isLoading = false;
          _isVerified = true;
        });
        await Future.delayed(const Duration(milliseconds: 700));
        if (mounted) {
          Navigator.of(context).pop(true);
        }
        return;
      }

      final expiraSegundos = (res['expiraEnSegundos'] as num?)?.toInt() ??
          _duracionPorDefectoSegundos;
      final cooldown = (res['cooldownSegundos'] as num?)?.toInt() ?? 30;

      setState(() {
        _isLoading = false;
        _userEmail = res['email']?.toString() ?? _userEmail;
        _simulatedCode = res['codigoSimulado']?.toString();
        _codeController.clear();
        if (res['errorProveedor'] != null) {
          _errorMessage = 'Aviso de correo: ${res['errorProveedor']}';
        }
      });

      _iniciarTemporizadorExpiracion(expiraSegundos);
      _iniciarCooldown(cooldown);
    } catch (e) {
      if (!mounted) return;
      final msg = e.toString().replaceFirst('Exception: ', '');
      setState(() {
        _isLoading = false;
        _errorMessage = msg;
      });
      // Si el usuario reabrió el modal mientras seguía vigente un código previo,
      // mantenemos el temporizador corriendo para que pueda ingresarlo.
      if (_expirationTimer == null || !_expirationTimer!.isActive) {
        _iniciarTemporizadorExpiracion(_duracionPorDefectoSegundos);
      }
    }
  }

  Future<void> _verificarCodigo() async {
    final code = _codeController.text.trim();
    if (code.length != 6) {
      setState(() {
        _errorMessage = 'Ingresa el código de 6 dígitos que enviamos a tu correo.';
      });
      return;
    }

    if (_codeExpired) {
      setState(() {
        _errorMessage = 'El código ha expirado (3 minutos). Solicita uno nuevo.';
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      await widget.authRepository.verifyEmailCode(code);
      if (!mounted) return;

      _expirationTimer?.cancel();
      setState(() {
        _isVerified = true;
        _isLoading = false;
      });

      await Future.delayed(const Duration(milliseconds: 700));
      if (mounted) {
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    final bool pocoTiempo = _remainingSeconds <= 30 && !_codeExpired;

    final Color timerColor = _codeExpired
        ? Colors.redAccent
        : (pocoTiempo ? const Color(0xFFFBBF24) : const Color(0xFF38BDF8));

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Container(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 34),
        decoration: const BoxDecoration(
          color: Color(0xFF1E293B),
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          boxShadow: [
            BoxShadow(
              color: Colors.black54,
              blurRadius: 20,
              offset: Offset(0, -5),
            ),
          ],
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Indicador de arrastre
              Center(
                child: Container(
                  width: 48,
                  height: 5,
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
              ),
              const SizedBox(height: 20),

              // Encabezado
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: _isVerified
                          ? const Color(0xFF10B981).withValues(alpha: 0.18)
                          : BroncosColors.sunsetOrange.withValues(alpha: 0.18),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      _isVerified
                          ? Icons.check_circle_rounded
                          : Icons.mark_email_read_outlined,
                      color: _isVerified
                          ? const Color(0xFF10B981)
                          : BroncosColors.sunsetOrange,
                      size: 28,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _isVerified
                              ? '¡Correo Confirmado!'
                              : 'Código de Verificación',
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 19,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          _isVerified
                              ? 'Tu cuenta ha sido verificada con éxito'
                              : 'Vigencia de seguridad de 3 minutos',
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 12.5,
                            color: Colors.white60,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 16),
              const Divider(color: Colors.white12),
              const SizedBox(height: 14),

              if (_errorMessage != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.redAccent.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: Colors.redAccent.withValues(alpha: 0.4),
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.error_outline,
                        color: Colors.redAccent,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _errorMessage!,
                          style: GoogleFonts.plusJakartaSans(
                            color: Colors.redAccent,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              if (!_isVerified) ...[
                Text(
                  'Enviamos un código de 6 dígitos a tu correo electrónico:',
                  style: GoogleFonts.plusJakartaSans(
                    fontSize: 13.5,
                    color: Colors.white70,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 10),

                // Correo del usuario + contador de 3 minutos
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: Colors.white.withValues(alpha: 0.12),
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.email_outlined,
                        color: BroncosColors.sunsetOrange,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _userEmail ?? 'Cargando correo...',
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: timerColor.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: timerColor.withValues(alpha: 0.45),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              _codeExpired
                                  ? Icons.timer_off_outlined
                                  : Icons.timer_outlined,
                              size: 14,
                              color: timerColor,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              _codeExpired
                                  ? 'Expirado'
                                  : _formatearTiempo(_remainingSeconds),
                              style: GoogleFonts.spaceMono(
                                fontSize: 12.5,
                                fontWeight: FontWeight.bold,
                                color: timerColor,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                if (_simulatedCode != null) ...[
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F253E),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: const Color(0xFF38BDF8).withValues(alpha: 0.5),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.info_outline,
                              color: Color(0xFF38BDF8),
                              size: 18,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Código Temporal de Respaldo',
                              style: GoogleFonts.plusJakartaSans(
                                color: const Color(0xFF38BDF8),
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Servidor en modo de pruebas o con restricción de envío. Tu código válido por 3 minutos es:',
                          style: GoogleFonts.plusJakartaSans(
                            color: Colors.white70,
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 10),
                        InkWell(
                          onTap: () {
                            _codeController.text = _simulatedCode!;
                          },
                          borderRadius: BorderRadius.circular(8),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.white24),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  _simulatedCode!,
                                  style: GoogleFonts.spaceMono(
                                    color: Colors.white,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 18,
                                    letterSpacing: 4,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                const Text(
                                  '(Toca para autocompletar)',
                                  style: TextStyle(
                                    color: Color(0xFF38BDF8),
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 18),

                // Campo de entrada del código de 6 dígitos
                Container(
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: _codeExpired
                          ? Colors.redAccent.withValues(alpha: 0.6)
                          : BroncosColors.sunsetOrange,
                      width: 1.8,
                    ),
                  ),
                  child: TextField(
                    controller: _codeController,
                    enabled: !_codeExpired && !_isLoading,
                    keyboardType: TextInputType.number,
                    textAlign: TextAlign.center,
                    maxLength: 6,
                    cursorColor: BroncosColors.sunsetOrange,
                    style: GoogleFonts.spaceMono(
                      fontSize: 26,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 12,
                      color: Colors.white,
                    ),
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                    ],
                    onSubmitted: (_) => _verificarCodigo(),
                    decoration: const InputDecoration(
                      isDense: true,
                      filled: true,
                      fillColor: Color(0xFF0F172A),
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      errorBorder: InputBorder.none,
                      disabledBorder: InputBorder.none,
                      hintText: '000000',
                      hintStyle: TextStyle(
                        color: Colors.white24,
                        letterSpacing: 12,
                      ),
                      counterText: '',
                      contentPadding: EdgeInsets.symmetric(vertical: 16),
                    ),
                  ),
                ),

                const SizedBox(height: 8),
                Text(
                  _codeExpired
                      ? 'El código venció tras 3 minutos. Solicita un nuevo código abajo.'
                      : 'Ingresa los 6 dígitos antes de que termine el contador de 3 minutos.',
                  textAlign: TextAlign.center,
                  style: GoogleFonts.plusJakartaSans(
                    fontSize: 12,
                    color: _codeExpired ? Colors.redAccent : Colors.white54,
                  ),
                ),

                const SizedBox(height: 20),

                CustomButton(
                  text: _codeExpired
                      ? 'Solicitar nuevo código'
                      : 'Verificar código',
                  isLoading: _isLoading,
                  icon: _codeExpired
                      ? Icons.refresh_rounded
                      : Icons.check_circle_outline,
                  onPressed: _codeExpired ? _enviarCodigo : _verificarCodigo,
                ),

                const SizedBox(height: 10),

                Center(
                  child: TextButton(
                    onPressed: (_cooldownSeconds > 0 || _isLoading)
                        ? null
                        : _enviarCodigo,
                    child: Text(
                      _cooldownSeconds > 0
                          ? 'Reenviar código en ${_cooldownSeconds}s'
                          : '¿No recibiste el correo? Reenviar código',
                      style: GoogleFonts.plusJakartaSans(
                        color: _cooldownSeconds > 0
                            ? Colors.white30
                            : BroncosColors.sunsetOrange,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ] else ...[
                // Estado verificado
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F291E),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: const Color(0xFF10B981),
                      width: 1.5,
                    ),
                  ),
                  child: Column(
                    children: [
                      const Icon(
                        Icons.verified_rounded,
                        color: Color(0xFF10B981),
                        size: 48,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        '¡Identidad verificada exitosamente!',
                        style: GoogleFonts.plusJakartaSans(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Tu correo electrónico quedó confirmado en Venú.',
                        textAlign: TextAlign.center,
                        style: GoogleFonts.plusJakartaSans(
                          color: Colors.white70,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
