using System.ComponentModel.DataAnnotations;

namespace VagaAqui.Application.Auth;

/// <summary>Regras de senha: 8 a 128 caracteres, com pelo menos uma letra e um número.</summary>
public static class PasswordPolicy
{
    public const int MinLength = 8;
    public const int MaxLength = 128;

    public const string Description = "A senha deve ter entre 8 e 128 caracteres, com pelo menos uma letra e um número.";

    public static bool IsSatisfiedBy(string? password) =>
        password is { Length: >= MinLength and <= MaxLength }
        && password.Any(char.IsLetter)
        && password.Any(char.IsDigit);
}

/// <summary>Valida a senha conforme <see cref="PasswordPolicy"/>.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class StrongPasswordAttribute : ValidationAttribute
{
    public StrongPasswordAttribute() : base(PasswordPolicy.Description)
    {
    }

    public override bool IsValid(object? value) => value is null || PasswordPolicy.IsSatisfiedBy(value as string);
}
