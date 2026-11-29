using System.Globalization;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Enums;

namespace VagaAqui.API.Auth;

/// <summary>Lê o usuário autenticado a partir das claims do token validado na requisição.</summary>
public sealed class CurrentUser(IHttpContextAccessor httpContextAccessor) : ICurrentUser
{
    private System.Security.Claims.ClaimsPrincipal? Principal => httpContextAccessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public int? UserId =>
        IsAuthenticated && int.TryParse(Principal!.FindFirst(AuthClaims.Subject)?.Value, NumberStyles.None, CultureInfo.InvariantCulture, out var id)
            ? id
            : null;

    public UserRole? Role =>
        IsAuthenticated && Enum.TryParse<UserRole>(Principal!.FindFirst(AuthClaims.Role)?.Value, out var role)
            ? role
            : null;

    public int RequireUserId() => UserId ?? throw new UnauthorizedException("Sessão inválida. Entre novamente.");
}
