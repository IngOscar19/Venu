import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/theme/broncos_theme.dart';
import '../../../shared/widgets/custom_button.dart';
import '../data/auth_repository.dart';

class ForgotPasswordScreen extends StatefulWidget {
  final String? initialEmail;

  const ForgotPasswordScreen({super.key, this.initialEmail});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _authRepo = AuthRepository();
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  // 0 = ingresar correo, 1 = verificar código (3 min), 2 = nueva contraseña
  int _step = 0;
  bool _isLoading = false;
  bool _obscureNewPassword = true;
  bool _obscureConfirmPassword = true;
  String? _errorMessage;
  String? _infoMessage;
  String? _resetToken;

  Timer? _countdownTimer;
  int _secondsRemaining = 0;
  int _resendCooldown = 0;

  @override
  void initState() {
    super.initState();
    if (widget.initialEmail != null && widget.initialEmail!.trim().isNotEmpty) {
      _emailController.text = widget.initialEmail!.trim();
    }
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _emailController.dispose();
    _codeController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  void _startTimers({int expiresInSeconds = 180, int cooldownSeconds = 30}) {
    _countdownTimer?.cancel();
    setState(() {
      _secondsRemaining = expiresInSeconds;
      _resendCooldown = cooldownSeconds;
    });

    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        if (_secondsRemaining > 0) _secondsRemaining--;
        if (_resendCooldown > 0) _resendCooldown--;
        if (_secondsRemaining == 0 && _resendCooldown == 0) {
          timer.cancel();
        }
      });
    });
  }

  String _formatCountdown(int totalSeconds) {
    final minutes = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final seconds = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  Future<void> _sendCode({bool isResend = false}) async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(() {
        _errorMessage = 'Ingresa un correo electrónico válido.';
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
      if (!isResend) _infoMessage = null;
    });

    try {
      final result = await _authRepo.requestPasswordReset(email);
      final expiraSeg = (result['expiraEnSegundos'] as num?)?.toInt() ?? 180;
      final cooldownSeg = (result['cooldownSegundos'] as num?)?.toInt() ?? 30;

      if (mounted) {
        setState(() {
          _step = 1;
          _codeController.clear();
          _infoMessage = result['mensaje']?.toString() ??
              'Enviamos un código de 6 dígitos a $email. Tienes 3 minutos para ingresarlo.';
        });
        _startTimers(expiresInSeconds: expiraSeg, cooldownSeconds: cooldownSeg);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _verifyCode() async {
    final code = _codeController.text.trim();
    if (code.length != 6) {
      setState(() {
        _errorMessage = 'Ingresa el código completo de 6 dígitos.';
      });
      return;
    }

    if (_secondsRemaining == 0) {
      setState(() {
        _errorMessage = 'El código expiró. Solicita un nuevo código.';
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final token = await _authRepo.verifyResetCode(
        email: _emailController.text.trim(),
        code: code,
      );

      _countdownTimer?.cancel();
      if (mounted) {
        setState(() {
          _resetToken = token;
          _step = 2;
          _infoMessage = 'Código verificado. Crea tu nueva contraseña.';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _resetPassword() async {
    final newPass = _newPasswordController.text;
    final confirmPass = _confirmPasswordController.text;

    if (newPass.length < 6) {
      setState(() {
        _errorMessage = 'La nueva contraseña debe tener al menos 6 caracteres.';
      });
      return;
    }

    if (newPass != confirmPass) {
      setState(() {
        _errorMessage = 'Las contraseñas no coinciden.';
      });
      return;
    }

    if (_resetToken == null) {
      setState(() {
        _errorMessage = 'Sesión de recuperación inválida. Vuelve a solicitar el código.';
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      await _authRepo.resetPassword(
        email: _emailController.text.trim(),
        resetToken: _resetToken!,
        newPassword: newPass,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('¡Contraseña actualizada! Ya puedes iniciar sesión.'),
            backgroundColor: Color(0xFF10B981),
            behavior: SnackBarBehavior.floating,
          ),
        );
        Navigator.of(context).pop(_emailController.text.trim());
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Widget _buildStepIndicator() {
    return Row(
      children: List.generate(3, (index) {
        final isActive = index <= _step;
        return Expanded(
          child: Container(
            height: 4,
            margin: EdgeInsets.only(right: index < 2 ? 6 : 0),
            decoration: BoxDecoration(
              color: isActive ? BroncosColors.sunsetOrange : const Color(0xFFE2E8F0),
              borderRadius: BorderRadius.circular(4),
            ),
          ),
        );
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final titles = [
      'Recuperar contraseña',
      'Verifica tu código',
      'Nueva contraseña',
    ];
    final subtitles = [
      'Ingresa el correo registrado en tu cuenta para enviarte un código de verificación.',
      'Ingresa el código de 6 dígitos enviado a ${_emailController.text.trim()}.',
      'Define una contraseña segura para acceder nuevamente a tu cuenta.',
    ];

    return Scaffold(
      backgroundColor: BroncosColors.background,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: () {
            if (_step == 1) {
              _countdownTimer?.cancel();
              setState(() {
                _step = 0;
                _errorMessage = null;
                _infoMessage = null;
              });
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 54,
                      height: 54,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            BroncosColors.sunsetOrange,
                            Color(0xFFFF7A45),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Icon(
                        _step == 0
                            ? Icons.mark_email_read_outlined
                            : _step == 1
                                ? Icons.pin_outlined
                                : Icons.lock_reset_rounded,
                        color: Colors.white,
                        size: 28,
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    titles[_step],
                    textAlign: TextAlign.center,
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: BroncosColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    subtitles[_step],
                    textAlign: TextAlign.center,
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13.5,
                      color: BroncosColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 20),
                  _buildStepIndicator(),
                  const SizedBox(height: 20),

                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: BroncosColors.borderOutline),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.02),
                          blurRadius: 10,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (_errorMessage != null) ...[
                          Container(
                            padding: const EdgeInsets.all(12),
                            margin: const EdgeInsets.only(bottom: 16),
                            decoration: BoxDecoration(
                              color: BroncosColors.errorContainer,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: BroncosColors.errorBorder),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.error_outline_rounded, size: 18, color: BroncosColors.error),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _errorMessage!,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: 12.5,
                                      color: BroncosColors.errorText,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],

                        if (_infoMessage != null && _errorMessage == null) ...[
                          Container(
                            padding: const EdgeInsets.all(12),
                            margin: const EdgeInsets.only(bottom: 16),
                            decoration: BoxDecoration(
                              color: const Color(0xFFECFDF5),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: const Color(0xFFA7F3D0)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.check_circle_outline_rounded, size: 18, color: Color(0xFF059669)),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _infoMessage!,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: 12.5,
                                      color: const Color(0xFF065F46),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],

                        // PASO 0: CORREO
                        if (_step == 0) ...[
                          Text(
                            'Correo electrónico',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: BroncosColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextField(
                            controller: _emailController,
                            keyboardType: TextInputType.emailAddress,
                            decoration: const InputDecoration(
                              hintText: 'ejemplo@correo.com',
                              prefixIcon: Icon(Icons.alternate_email_rounded, size: 18),
                            ),
                          ),
                          const SizedBox(height: 20),
                          CustomButton(
                            text: 'Enviar código',
                            icon: Icons.send_rounded,
                            isLoading: _isLoading,
                            onPressed: () => _sendCode(),
                          ),
                        ],

                        // PASO 1: CÓDIGO 6 DÍGITOS (3 MINUTOS)
                        if (_step == 1) ...[
                          Container(
                            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 14),
                            margin: const EdgeInsets.only(bottom: 16),
                            decoration: BoxDecoration(
                              color: _secondsRemaining > 0
                                  ? const Color(0xFFFFF7ED)
                                  : BroncosColors.errorContainer,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: _secondsRemaining > 0
                                    ? const Color(0xFFFED7AA)
                                    : BroncosColors.errorBorder,
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.timer_outlined,
                                  size: 18,
                                  color: _secondsRemaining > 0
                                      ? BroncosColors.sunsetOrange
                                      : BroncosColors.error,
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  _secondsRemaining > 0
                                      ? 'El código expira en ${_formatCountdown(_secondsRemaining)}'
                                      : 'Código expirado. Solicita uno nuevo.',
                                  style: GoogleFonts.plusJakartaSans(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: _secondsRemaining > 0
                                        ? const Color(0xFFC2410C)
                                        : BroncosColors.errorText,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            'Código de 6 dígitos',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: BroncosColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextField(
                            controller: _codeController,
                            keyboardType: TextInputType.number,
                            maxLength: 6,
                            textAlign: TextAlign.center,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 8,
                              color: BroncosColors.textPrimary,
                            ),
                            decoration: const InputDecoration(
                              counterText: '',
                              hintText: '000000',
                            ),
                          ),
                          const SizedBox(height: 18),
                          CustomButton(
                            text: 'Verificar código',
                            icon: Icons.verified_outlined,
                            isLoading: _isLoading,
                            onPressed: _verifyCode,
                          ),
                          const SizedBox(height: 12),
                          Center(
                            child: TextButton(
                              onPressed: (_resendCooldown > 0 || _isLoading)
                                  ? null
                                  : () => _sendCode(isResend: true),
                              child: Text(
                                _resendCooldown > 0
                                    ? 'Reenviar código en ${_resendCooldown}s'
                                    : '¿No te llegó? Reenviar código',
                                style: GoogleFonts.plusJakartaSans(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: _resendCooldown > 0
                                      ? BroncosColors.textMuted
                                      : BroncosColors.sunsetOrange,
                                ),
                              ),
                            ),
                          ),
                        ],

                        // PASO 2: NUEVA CONTRASEÑA
                        if (_step == 2) ...[
                          Text(
                            'Nueva contraseña',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: BroncosColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextField(
                            controller: _newPasswordController,
                            obscureText: _obscureNewPassword,
                            decoration: InputDecoration(
                              hintText: 'Mínimo 6 caracteres',
                              prefixIcon: const Icon(Icons.lock_outline_rounded, size: 18),
                              suffixIcon: IconButton(
                                icon: Icon(
                                  _obscureNewPassword
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  size: 18,
                                  color: BroncosColors.textMuted,
                                ),
                                onPressed: () {
                                  setState(() => _obscureNewPassword = !_obscureNewPassword);
                                },
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'Confirmar nueva contraseña',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: BroncosColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextField(
                            controller: _confirmPasswordController,
                            obscureText: _obscureConfirmPassword,
                            decoration: InputDecoration(
                              hintText: 'Repite tu nueva contraseña',
                              prefixIcon: const Icon(Icons.lock_outline_rounded, size: 18),
                              suffixIcon: IconButton(
                                icon: Icon(
                                  _obscureConfirmPassword
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  size: 18,
                                  color: BroncosColors.textMuted,
                                ),
                                onPressed: () {
                                  setState(() => _obscureConfirmPassword = !_obscureConfirmPassword);
                                },
                              ),
                            ),
                          ),
                          const SizedBox(height: 20),
                          CustomButton(
                            text: 'Guardar nueva contraseña',
                            icon: Icons.check_rounded,
                            isLoading: _isLoading,
                            onPressed: _resetPassword,
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
