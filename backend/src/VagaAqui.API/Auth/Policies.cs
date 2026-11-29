namespace VagaAqui.API.Auth;

/// <summary>Políticas de autorização por perfil.</summary>
public static class Policies
{
    public const string CandidateOnly = nameof(CandidateOnly);
    public const string CompanyOnly = nameof(CompanyOnly);
}
