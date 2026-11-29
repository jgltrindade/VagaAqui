using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Interfaces;

/// <summary>Usuário autenticado na requisição atual (extraído do token de acesso).</summary>
public interface ICurrentUser
{
    bool IsAuthenticated { get; }
    int? UserId { get; }
    UserRole? Role { get; }

    /// <summary>Id do usuário autenticado; lança <c>UnauthorizedException</c> se não houver sessão.</summary>
    int RequireUserId();
}
