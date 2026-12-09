namespace EventTicketing.Api.DTOs.Auth;

public record ForgotPasswordDto(string Email);

public record VerifyResetCodeDto(string Email, string Code);

public record ResetPasswordDto(string Email, string ResetToken, string NewPassword);
