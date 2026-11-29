using System.ComponentModel.DataAnnotations;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Auth;

internal static class AuthValidation
{
    // Mais restritivo que [EmailAddress], que aceita qualquer texto com "@".
    public const string EmailPattern = @"^[^@\s]+@[^@\s]+\.[^@\s]+$";
    public const string EmailMessage = "Informe um e-mail válido.";
}

/// <summary>Cadastro de conta. Candidatos informam <see cref="FullName"/>; empresas, razão social e nome fantasia.</summary>
public sealed record RegisterRequest : IValidatableObject
{
    [Required(ErrorMessage = "Informe o tipo de conta.")]
    [EnumDataType(typeof(UserRole), ErrorMessage = "Tipo de conta inválido.")]
    public UserRole? Role { get; init; }

    [Required(ErrorMessage = "Informe o e-mail.")]
    [MaxLength(254, ErrorMessage = "O e-mail deve ter no máximo 254 caracteres.")]
    [RegularExpression(AuthValidation.EmailPattern, ErrorMessage = AuthValidation.EmailMessage)]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe a senha.")]
    [StrongPassword]
    public string Password { get; init; } = string.Empty;

    [MaxLength(150, ErrorMessage = "O nome deve ter no máximo 150 caracteres.")]
    public string? FullName { get; init; }

    [MaxLength(150, ErrorMessage = "A razão social deve ter no máximo 150 caracteres.")]
    public string? LegalName { get; init; }

    [MaxLength(150, ErrorMessage = "O nome fantasia deve ter no máximo 150 caracteres.")]
    public string? TradeName { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Role == UserRole.Candidate && string.IsNullOrWhiteSpace(FullName))
        {
            yield return new ValidationResult("Informe seu nome completo.", [nameof(FullName)]);
        }

        if (Role == UserRole.Company)
        {
            if (string.IsNullOrWhiteSpace(LegalName))
            {
                yield return new ValidationResult("Informe a razão social.", [nameof(LegalName)]);
            }

            if (string.IsNullOrWhiteSpace(TradeName))
            {
                yield return new ValidationResult("Informe o nome fantasia.", [nameof(TradeName)]);
            }
        }
    }
}

public sealed record LoginRequest
{
    [Required(ErrorMessage = "Informe o e-mail.")]
    [MaxLength(254)]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe a senha.")]
    [MaxLength(PasswordPolicy.MaxLength)]
    public string Password { get; init; } = string.Empty;
}

public sealed record ForgotPasswordRequest
{
    [Required(ErrorMessage = "Informe o e-mail.")]
    [MaxLength(254)]
    [RegularExpression(AuthValidation.EmailPattern, ErrorMessage = AuthValidation.EmailMessage)]
    public string Email { get; init; } = string.Empty;
}

public sealed record ResetPasswordRequest
{
    [Required(ErrorMessage = "O link de redefinição é inválido.")]
    [MaxLength(200)]
    public string Token { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe a nova senha.")]
    [StrongPassword]
    public string NewPassword { get; init; } = string.Empty;
}

public sealed record AuthUserResponse(int Id, string Email, UserRole Role, string DisplayName);

/// <summary>Resposta de login/cadastro: token de acesso (Bearer) e dados básicos do usuário.</summary>
public sealed record AuthResponse(string AccessToken, DateTime ExpiresAt, AuthUserResponse User);

public sealed record MessageResponse(string Message);
