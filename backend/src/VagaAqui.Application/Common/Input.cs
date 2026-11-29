using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Application.Common;

/// <summary>Normalização de texto vindo de formulários.</summary>
public static class Input
{
    /// <summary>Remove espaços nas pontas; texto vazio vira <c>null</c>.</summary>
    public static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static string Required(string? value) => value?.Trim() ?? string.Empty;

    public static string? Digits(string? value)
    {
        var digits = value is null ? string.Empty : new string(value.Where(char.IsAsciiDigit).ToArray());
        return digits.Length == 0 ? null : digits;
    }
}

/// <summary>Telefone brasileiro com DDD: 10 ou 11 dígitos (pontuação é ignorada).</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class BrazilianPhoneAttribute() : ValidationAttribute("Informe um telefone com DDD (10 ou 11 dígitos).")
{
    public override bool IsValid(object? value) =>
        value is not string text || string.IsNullOrWhiteSpace(text) || Input.Digits(text)?.Length is 10 or 11;
}

/// <summary>Sigla de UF válida.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class BrazilianStateAttribute() : ValidationAttribute("Informe a sigla de um estado brasileiro (ex.: SC).")
{
    public override bool IsValid(object? value) =>
        value is not string text || string.IsNullOrWhiteSpace(text) || Domain.Common.BrazilianStates.IsValid(text.Trim());
}

/// <summary>Resolve o perfil (empresa ou candidato) do usuário autenticado.</summary>
public static class CurrentProfile
{
    public static async Task<int> CompanyIdAsync(this IAppDbContext db, ICurrentUser currentUser, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var id = await db.Companies.Where(c => c.UserId == userId).Select(c => (int?)c.Id).SingleOrDefaultAsync(cancellationToken);
        return id ?? throw new ForbiddenException("Esta operação é exclusiva para contas de empresa.");
    }

    public static async Task<int> CandidateIdAsync(this IAppDbContext db, ICurrentUser currentUser, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var id = await db.Candidates.Where(c => c.UserId == userId).Select(c => (int?)c.Id).SingleOrDefaultAsync(cancellationToken);
        return id ?? throw new ForbiddenException("Esta operação é exclusiva para contas de candidato.");
    }
}
