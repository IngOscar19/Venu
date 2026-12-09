namespace EventTicketing.Api.Domain.Entities;

public class PasswordResetCode
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? ResetToken { get; set; }
    public int Attempts { get; set; } = 0;
    public bool IsVerified { get; set; } = false;
    public bool IsUsed { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? ResetTokenExpiresAt { get; set; }

    public User User { get; set; } = null!;
}
